import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root,
  base: './',
  server: { host: '127.0.0.1', port: 5184, strictPort: true },
  build: { target: 'es2022', outDir: resolve(root, 'build'), emptyOutDir: true,
    rolldownOptions: { input: { display: resolve(root, 'index.html'),
      dashboard: resolve(root, 'dashboard.html') } } },
});
