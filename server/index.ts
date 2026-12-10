import { createApp } from './app.ts';
import { createClaudeModel } from './claude.ts';

const port = Number(process.env.PORT) || 8787;

// Loopback only: anyone who can reach this port can spend your API credit.
createApp(createClaudeModel()).listen(port, '127.0.0.1', () => {
  console.log(`Model server on http://127.0.0.1:${port}`);
});
