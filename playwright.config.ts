import { defineConfig, devices } from '@playwright/test';

const WEB = 5190;
const API = 8797;

// Runs the real UI against the real HTTP server, with a fake model behind it: no API key, no cost.
export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${WEB}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node test/e2e/fake-server.ts',
      env: { PORT: String(API) },
      url: `http://127.0.0.1:${API}/api/health`,
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${WEB} --strictPort`,
      env: { API_PORT: String(API) },
      url: `http://127.0.0.1:${WEB}`,
      reuseExistingServer: false,
    },
  ],
});
