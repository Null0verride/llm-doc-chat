import type { ChatRequest } from '../shared/protocol.ts';

const MAX_TURNS = 100;
const MAX_PASSAGES = 8;

const isString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

/** The browser is untrusted: returns a clean copy of the request, or null. */
export function parseChatRequest(body: unknown): ChatRequest | null {
  const { turns, passages } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(turns) || turns.length === 0 || turns.length > MAX_TURNS) return null;
  if (!Array.isArray(passages) || passages.length > MAX_PASSAGES) return null;
  const turnsOk = turns.every((t) => (t?.role === 'user' || t?.role === 'assistant') && isString(t.content, 100_000));
  const passagesOk = passages.every((p) => isString(p?.id, 200) && isString(p.docName, 300) && isString(p.text, 4000));
  if (!turnsOk || !passagesOk || turns.at(-1).role !== 'user') return null;
  return {
    turns: turns.map((t) => ({ role: t.role, content: t.content })),
    passages: passages.map((p) => ({ id: p.id, docName: p.docName, text: p.text })),
  };
}
