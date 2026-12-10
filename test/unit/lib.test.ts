import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunk, retrieve, tokenize } from '../../web/src/lib/retrieve.ts';
import { trimHistory } from '../../web/src/lib/history.ts';
import { readEvents } from '../../web/src/lib/sse.ts';
import { createMockProvider, mockReply } from '../../web/src/providers/mock.ts';

test('chunk packs short paragraphs and splits long ones without losing text', () => {
  assert.deepEqual(chunk('one\n\ntwo', 100), ['one\n\ntwo']);
  const long = 'word '.repeat(500).trim();
  const parts = chunk(long, 100);
  assert.ok(parts.every((p) => p.length <= 100));
  assert.equal(parts.join(' ').replace(/\s+/g, ' '), long);
  assert.deepEqual(chunk('  \n\n '), []);
});

test('retrieve ranks the relevant passage first and falls back to the opening ones', () => {
  const docs = [{ id: 'd', name: 'shop.md', chunks: ['Returns are due at 6 pm.', 'A tent deposit is 50 dollars.'] }];
  assert.equal(retrieve('How much is the deposit for a tent?', docs)[0]!.id, 'd:1');
  assert.equal(retrieve('summarize', docs).length, 2);
  assert.deepEqual(retrieve('anything', []), []);
  assert.deepEqual(tokenize('The Deposits!'), ['deposit']);
});

test('trimHistory keeps the newest turns, drops empty ones and starts with the user', () => {
  const turns = Array.from({ length: 100 }, (_, i) => ({
    role: i % 2 ? ('assistant' as const) : ('user' as const),
    content: `turn ${i}`,
  }));
  turns.push({ role: 'user', content: 'last' });
  const kept = trimHistory(turns, 6);
  assert.equal(kept[0]!.role, 'user');
  assert.equal(kept.at(-1)!.content, 'last');
  assert.ok(kept.length <= 6);
  assert.deepEqual(
    trimHistory([
      { role: 'user', content: 'a' },
      { role: 'assistant', content: '' },
    ]),
    [{ role: 'user', content: 'a' }],
  );
  assert.equal(trimHistory([{ role: 'user', content: 'x'.repeat(100) }], 40, 10).length, 1);
});

test('readEvents reassembles events split across network chunks', async () => {
  const bytes = new TextEncoder().encode('data: {"type":"delta","text":"héllo"}\n\ndata: {"type":"done"}\n\n');
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  const events = [];
  for await (const event of readEvents(body)) events.push(event);
  assert.deepEqual(events, [{ type: 'delta', text: 'héllo' }, { type: 'done' }]);
});

test('the mock quotes the matching sentence and says so when there is none', () => {
  const passages = [{ id: '1', docName: 'a', text: 'Hours are 9 to 5. The deposit is 50 dollars.' }];
  const ask = (content: string) => mockReply({ turns: [{ role: 'user', content }], passages });
  assert.match(ask('what is the deposit?'), /> The deposit is 50 dollars\.[\s\S]*\[1\]/);
  assert.match(ask('zebra migration'), /could not find/);
});

test('the mock stops when aborted', async () => {
  const controller = new AbortController();
  const request = { turns: [{ role: 'user' as const, content: 'long answer' }], passages: [] };
  let tokens = 0;
  await assert.rejects(async () => {
    for await (const _token of createMockProvider({ delayMs: 1 }).stream(request, controller.signal)) {
      if (++tokens === 3) controller.abort();
    }
  });
  assert.equal(tokens, 3);
});
