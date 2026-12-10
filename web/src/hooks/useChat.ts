import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatTurn, Passage } from '../../../shared/protocol.ts';
import { trimHistory } from '../lib/history.ts';
import { retrieve, type Doc } from '../lib/retrieve.ts';
import type { ChatProvider } from '../providers/types.ts';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'streaming' | 'done' | 'stopped' | 'error';
  error?: string;
  sources?: Passage[];
}

export function useChat(provider: ChatProvider, docs: Doc[]) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const running = useRef<AbortController | null>(null);

  const patch = useCallback((id: string, change: Partial<Message>) => {
    setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...change } : m)));
  }, []);

  const run = useCallback(
    async (history: Message[], question: string) => {
      const controller = new AbortController();
      running.current = controller;
      setStreaming(true);

      const passages = retrieve(question, docs);
      const id = crypto.randomUUID();
      const user: Message = { id: crypto.randomUUID(), role: 'user', content: question, status: 'done' };
      const reply: Message = { id, role: 'assistant', content: '', status: 'streaming', sources: passages };
      setMessages([...history, user, reply]);

      // Render at most once per frame, however fast the tokens arrive.
      let content = '';
      let frame = 0;
      const flush = () => {
        frame = 0;
        patch(id, { content });
      };
      try {
        const turns: ChatTurn[] = trimHistory([...history, user]);
        for await (const text of provider.stream({ turns, passages }, controller.signal)) {
          content += text;
          frame ||= requestAnimationFrame(flush);
        }
        patch(id, { content, status: 'done' });
      } catch (error) {
        if (controller.signal.aborted) patch(id, { content, status: 'stopped' });
        else patch(id, { content, status: 'error', error: error instanceof Error ? error.message : String(error) });
      } finally {
        cancelAnimationFrame(frame);
        // A cleared conversation may already have started a new answer.
        if (running.current === controller) {
          running.current = null;
          setStreaming(false);
        }
      }
    },
    [provider, docs, patch],
  );

  const send = useCallback(
    (question: string) => {
      const text = question.trim();
      if (text && !running.current) void run(messages, text);
    },
    [messages, run],
  );

  /** Re-asks the last question, replacing its failed or stopped answer. */
  const retry = useCallback(() => {
    const question = messages.at(-2);
    if (question?.role === 'user' && !running.current) void run(messages.slice(0, -2), question.content);
  }, [messages, run]);

  const stop = useCallback(() => running.current?.abort(), []);

  const reset = useCallback((next: Message[] = []) => {
    running.current?.abort();
    running.current = null;
    setStreaming(false);
    setMessages(next);
  }, []);

  useEffect(() => () => running.current?.abort(), []);

  return { messages, streaming, send, retry, stop, reset };
}
