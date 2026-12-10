// The real HTTP server with a scripted model behind it, for Playwright.
import { setTimeout as sleep } from 'node:timers/promises';
import { createApp } from '../../server/app.ts';

createApp(async function* ({ turns }, signal) {
  for (const word of ['Hello ', 'from ', 'the ', 'server. ', `You said: ${turns.at(-1)!.content}`]) {
    await sleep(20, undefined, { signal });
    yield word;
  }
}).listen(Number(process.env.PORT), '127.0.0.1');
