import type { ChatRequest, ChatTurn, Passage } from '../shared/protocol.ts';

const MAX_TURNS = 100;
const MAX_PASSAGES = 8;

const isString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isTurn = (value: unknown): value is ChatTurn =>
  isObject(value) && (value.role === 'user' || value.role === 'assistant') && isString(value.content, 100_000);

const isPassage = (value: unknown): value is Passage =>
  isObject(value) && isString(value.id, 200) && isString(value.docName, 300) && isString(value.text, 4000);

/** The browser is untrusted: returns a clean copy of the request, or null. */
export function parseChatRequest(body: unknown): ChatRequest | null {
  if (!isObject(body)) return null;
  const { turns, passages } = body;
  if (!Array.isArray(turns) || turns.length === 0 || turns.length > MAX_TURNS) return null;
  if (!Array.isArray(passages) || passages.length > MAX_PASSAGES) return null;
  if (!turns.every(isTurn) || !passages.every(isPassage) || turns.at(-1)?.role !== 'user') return null;
  return {
    turns: turns.map(({ role, content }) => ({ role, content })),
    passages: passages.map(({ id, docName, text }) => ({ id, docName, text })),
  };
}
