import type { ChatRequest } from '../../../shared/protocol.ts';

/**
 * Everything the UI knows about a model. To add one, implement this and add it to `providers/index.ts`.
 * `stream` yields text fragments in order, throws on failure and stops when `signal` aborts.
 */
export interface ChatProvider {
  id: string;
  label: string;
  stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<string>;
}

/** At least one, so there is always a model to select. */
export type Providers = [ChatProvider, ...ChatProvider[]];
