import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: '.vite/test-worker',
    emptyOutDir: true,
    lib: {
      entry: { 'catalog-worker': 'src/worker/catalog-worker.ts', 'media-stream': 'src/main/media-stream.ts' },
      formats: ['cjs'],
      fileName: (_format, name) => `${name}.cjs`,
    },
    rollupOptions: {
      external: ['better-sqlite3', 'node:worker_threads', 'node:crypto', 'node:path', 'node:fs', 'node:fs/promises', 'node:stream'],
    },
  },
});
