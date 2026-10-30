import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      external: ['better-sqlite3', 'node:worker_threads', 'node:crypto', 'node:fs', 'node:path'],
    },
  },
});
