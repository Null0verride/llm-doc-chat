import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import Anthropic from '@anthropic-ai/sdk';
import { createApp, ModelError, type Model } from '../../server/app.ts';
import { createClaudeModel, DEFAULT_MODEL, systemPrompt } from '../../server/claude.ts';
import { readEvents } from '../../web/src/lib/sse.ts';

const valid = { turns: [{ role: 'user', content: 'hi' }], passages: [] };

async function start(t: TestContext, model: Model) {
  const server = createApp(model).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const post = (url: string, body: unknown, type = 'application/json', signal?: AbortSignal) =>
  fetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': type },
    body: JSON.stringify(body),
    signal: signal ?? null,
  });

async function events(response: Response) {
  const all = [];
  for await (const event of readEvents(response.body!)) all.push(event);
  return all;
}

test('streams the model output as server-sent events', async (t) => {
  const url = await start(t, async function* () {
    yield 'Hel';
    yield 'lo';
  });
  assert.deepEqual(await events(await post(url, valid)), [
    { type: 'delta', text: 'Hel' },
    { type: 'delta', text: 'lo' },
    { type: 'done' },
  ]);
});

test('only shows the browser error messages that are meant for it', async (t) => {
  t.mock.method(console, 'error', () => {});
  let error: Error = new ModelError('Rate limited.');
  const url = await start(t, async function* () {
    throw error;
  });
  assert.deepEqual(await events(await post(url, valid)), [{ type: 'error', message: 'Rate limited.' }]);
  error = new Error('secret internals');
  assert.deepEqual(await events(await post(url, valid)), [{ type: 'error', message: 'The model request failed.' }]);
});

test('rejects bad input, other content types and foreign hosts', async (t) => {
  const url = await start(t, async function* () {
    assert.fail('the model must not be called');
  });
  assert.equal((await post(url, { turns: [] })).status, 400);
  assert.equal((await post(url, { ...valid, turns: [{ role: 'system', content: 'x' }] })).status, 400);
  assert.equal((await post(url, { ...valid, passages: [{ id: 1 }] })).status, 400);
  assert.equal((await post(url, valid, 'text/plain')).status, 415);
  assert.equal((await fetch(`${url}/nope`)).status, 404);
  const status = await new Promise((resolve) => {
    httpRequest(`${url}/api/health`, { headers: { host: 'evil.example' } }, (res) => resolve(res.statusCode)).end();
  });
  assert.equal(status, 403);
});

test('aborts the model when the browser disconnects', async (t) => {
  let aborted!: () => void;
  const done = new Promise<void>((resolve) => (aborted = resolve));
  const url = await start(t, async function* (_request, signal) {
    signal.addEventListener('abort', () => aborted());
    yield 'first';
    await new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason as Error)));
  });
  const controller = new AbortController();
  const response = await post(url, valid, 'application/json', controller.signal);
  await response.body!.getReader().read();
  controller.abort();
  await done;
});

/** The Claude adapter against a fake HTTP transport, so the real SDK builds and parses everything. */
function fakeClaude(stopReason: string, status = 200) {
  const sent: { body: Record<string, unknown>; headers: Headers }[] = [];
  const sse = [
    {
      type: 'message_start',
      message: {
        id: 'm',
        type: 'message',
        role: 'assistant',
        model: DEFAULT_MODEL,
        content: [],
        stop_reason: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Hi' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: stopReason }, usage: { output_tokens: 2 } },
    { type: 'message_stop' },
  ]
    .map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    .join('');
  const client = new Anthropic({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: async (_url, init) => {
      const body = JSON.parse(init!.body as string) as Record<string, unknown>;
      sent.push({ body, headers: new Headers(init!.headers) });
      return status === 200
        ? new Response(sse, { headers: { 'content-type': 'text/event-stream' } })
        : Response.json({ type: 'error', error: { type: 'x', message: 'x' } }, { status });
    },
  });
  return { client, sent };
}

async function collect(model: Model) {
  let text = '';
  const request = { turns: [{ role: 'user' as const, content: 'hi' }], passages: [] };
  for await (const part of model(request, new AbortController().signal)) text += part;
  return text;
}

test('the Claude adapter streams text and asks for refusal fallbacks', async () => {
  const { client, sent } = fakeClaude('end_turn');
  assert.equal(await collect(createClaudeModel(client, DEFAULT_MODEL)), 'Hi');
  assert.equal(sent[0]!.body.model, DEFAULT_MODEL);
  assert.equal(sent[0]!.body.fallbacks, 'default');
  assert.match(sent[0]!.headers.get('anthropic-beta')!, /server-side-fallback-2026-07-01/);
});

test('the Claude adapter leaves model-specific options off for other models', async () => {
  const { client, sent } = fakeClaude('end_turn');
  await collect(createClaudeModel(client, 'claude-haiku-5-5'));
  assert.equal(sent[0]!.body.fallbacks, undefined);
  assert.equal(sent[0]!.body.output_config, undefined);
});

test('the Claude adapter reports refusals, truncation and API errors', async (t) => {
  t.mock.method(console, 'error', () => {});
  const run = (stop: string, status?: number) => collect(createClaudeModel(fakeClaude(stop, status).client));
  await assert.rejects(run('refusal'), /declined/);
  await assert.rejects(run('max_tokens'), /cut off/);
  await assert.rejects(run('end_turn', 401), /credentials/);
  await assert.rejects(run('end_turn', 429), /Rate limited/);
  await assert.rejects(run('end_turn', 500), /500/);
});

test('the system prompt numbers the passages', () => {
  assert.doesNotMatch(systemPrompt([]), /passage/);
  assert.match(systemPrompt([{ id: '1', docName: 'a "b".md', text: 'T' }]), /number="1" document="a \\"b\\".md">\nT/);
});
