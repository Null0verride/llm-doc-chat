// Runs the model server and the Vite dev server together; Ctrl+C stops both.
import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['--env-file-if-exists=.env', 'server/index.ts'], { stdio: 'inherit' });
const ui = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' });

// The UI works without the server (mock model), so only the UI exiting ends the session.
ui.on('exit', (code) => {
  server.kill();
  process.exit(code ?? 0);
});
