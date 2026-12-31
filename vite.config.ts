import { defineConfig } from 'vite';
import { version } from './package.json' with { type: 'json' };

const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev';

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(`v${version} · ${commit}`) },
  build: { chunkSizeWarningLimit: 900 },
});
