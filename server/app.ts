import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { ChatRequest, StreamEvent } from '../shared/protocol.ts';
import { parseChatRequest } from './validate.ts';

/** Produces an answer as text fragments. The server doesn't care which model is behind it. */
export type Model = (request: ChatRequest, signal: AbortSignal) => AsyncIterable<string>;

/** An error whose message is safe to show in the browser. */
export class ModelError extends Error {}

const MAX_BODY = 1_000_000;
const LOCAL_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error('body too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function reply(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

export function createApp(model: Model) {
  return createServer(async (req, res) => {
    // This server spends your API credit, so it only answers requests addressed to this machine
    // (blocks DNS rebinding) and only JSON (another website can't send that without a CORS preflight).
    if (!LOCAL_HOST.test(req.headers.host ?? '')) return reply(res, 403, { error: 'forbidden' });
    if (req.method === 'GET' && req.url === '/api/health') return reply(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/api/chat') return reply(res, 404, { error: 'not found' });
    if (!req.headers['content-type']?.startsWith('application/json')) {
      return reply(res, 415, { error: 'send application/json' });
    }

    const request = parseChatRequest(await readJson(req).catch(() => null));
    if (!request) return reply(res, 400, { error: 'invalid request' });

    // Stop paying for an answer nobody is waiting for.
    const controller = new AbortController();
    res.on('close', () => controller.abort());

    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    res.flushHeaders();
    const send = (event: StreamEvent) => res.write(`data: ${JSON.stringify(event)}\n\n`);
    try {
      for await (const text of model(request, controller.signal)) send({ type: 'delta', text });
      send({ type: 'done' });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      send({ type: 'error', message: error instanceof ModelError ? error.message : 'The model request failed.' });
    }
    res.end();
  });
}
