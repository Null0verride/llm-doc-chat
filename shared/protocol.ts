// The contract between the browser and the model server. Types only, so both sides can import it.

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface Passage {
  id: string;
  docName: string;
  text: string;
}

export interface ChatRequest {
  turns: ChatTurn[];
  passages: Passage[];
}

/** One server-sent event on POST /api/chat. */
export type StreamEvent = { type: 'delta'; text: string } | { type: 'done' } | { type: 'error'; message: string };
