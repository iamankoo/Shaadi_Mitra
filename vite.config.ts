import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/**
 * The production Content-Security-Policy from public/_headers, so `vite preview` (used by the
 * PDF e2e tests against production builds) enforces the same policy Cloudflare serves.
 */
function productionCsp(): string {
  const line = readFileSync('public/_headers', 'utf8')
    .split('\n')
    .find((l) => l.trim().startsWith('Content-Security-Policy:'));
  return line ? line.split(':').slice(1).join(':').trim() : '';
}

// Static, client-only build. Output in dist/ is served by Cloudflare static assets.
// `--mode lab` (npm run build:lab) also includes the Phase 2 PDF lab, in dist-lab/.
export default defineConfig(({ command, mode }) => ({
  define: {
    __PDF_LAB__: JSON.stringify(command === 'serve' || mode === 'lab'),
  },
  build: {
    target: 'es2022',
    outDir: mode === 'lab' ? 'dist-lab' : 'dist',
    assetsInlineLimit: 0, // keep fonts/images as cacheable files, never inlined
    sourcemap: false,
  },
  preview: {
    headers: { 'Content-Security-Policy': productionCsp() },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}));
