import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { mockApi } from './preview/mock-api';

/**
 * Local browser preview with a mocked Devvit client and in-memory API.
 * `npm run preview:local`, then open http://localhost:5199/splash.html
 * For real Reddit testing use `npm run dev` (devvit playtest).
 */
export default defineConfig({
  root: fileURLToPath(new URL('../src/client', import.meta.url)),
  plugins: [react(), mockApi()],
  resolve: {
    alias: {
      '@devvit/web/client': fileURLToPath(
        new URL('./preview/devvit-mock.ts', import.meta.url)
      ),
    },
  },
  server: { port: 5199, strictPort: true },
});
