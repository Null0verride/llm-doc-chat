import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// UI lives in web/. The optional model server runs on 8787 and Vite proxies /api to it in dev.
export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: {
    port: 5180,
    host: '127.0.0.1',
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 8787}` },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
