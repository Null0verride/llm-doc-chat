import type { ChatRequest, Passage } from '../../../shared/protocol.ts';
import { tokenize } from '../lib/retrieve.ts';
import type { ChatProvider } from './types.ts';

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason as Error);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason as Error);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** The sentence in the passages that shares the most words with the question. */
function bestSentence(question: string, passages: Passage[]) {
  const wanted = new Set(tokenize(question));
  let best = { score: 0, text: '', source: 0 };
  passages.forEach((passage, i) => {
    for (const sentence of passage.text.split(/(?<=[.!?])\s+|\n+/)) {
      const score = new Set(tokenize(sentence).filter((word) => wanted.has(word))).size;
      if (score > best.score) best = { score, text: sentence.trim(), source: i + 1 };
    }
  });
  return best;
}

export function mockReply({ turns, passages }: ChatRequest): string {
  const question = turns.at(-1)?.content ?? '';
  if (/long answer/i.test(question)) {
    return Array.from({ length: 80 }, (_, i) => `Point ${i + 1}: this is a deliberately long streamed answer.`).join(
      '\n\n',
    );
  }
  if (passages.length === 0) {
    return `This is the **mock model**, so nothing leaves your browser. You asked:\n\n> ${question.replace(/\n/g, '\n> ')}\n\nAdd a document to ask questions about it, or switch the model to Claude.`;
  }
  const best = bestSentence(question, passages);
  if (best.score === 0) return 'I could not find anything about that in your documents.';
  return `From your documents:\n\n> ${best.text}\n\nSource: [${best.source}]`;
}

/** Deterministic stand-in for a model. A question containing `/error` fails once, so Retry can be tried. */
export function createMockProvider({ delayMs = 15 } = {}): ChatProvider {
  const failed = new Set<string>();
  return {
    id: 'mock',
    label: 'Mock (runs in your browser)',
    async *stream(request, signal) {
      const question = request.turns.at(-1)?.content ?? '';
      if (question.includes('/error') && !failed.has(question)) {
        failed.add(question);
        await sleep(delayMs, signal);
        throw new Error('The mock model failed on purpose. Press Retry.');
      }
      for (const token of mockReply(request).match(/\s*\S+/g) ?? []) {
        await sleep(delayMs, signal);
        yield token;
      }
    },
  };
}
