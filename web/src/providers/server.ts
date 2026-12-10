import { readEvents } from '../lib/sse.ts';
import type { ChatProvider } from './types.ts';

/** Streams from the local model server, which holds the API key. */
export const serverProvider: ChatProvider = {
  id: 'claude',
  label: 'Claude (local server)',
  async *stream(request, signal) {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    }).catch((error: unknown) => {
      if (signal.aborted) throw error;
      throw new Error('Could not reach the model server. Start it with `npm run server`.');
    });
    if (!response.ok || !response.body) {
      throw new Error(`The model server answered ${response.status}. Is \`npm run server\` running?`);
    }
    for await (const event of readEvents(response.body)) {
      if (event.type === 'delta') yield event.text;
      else if (event.type === 'error') throw new Error(event.message);
      else return;
    }
    // A stream that ends without "done" was cut off; don't pass a partial answer off as complete.
    throw new Error('The connection closed before the answer finished.');
  },
};
