import { defineConfig } from 'vitest/config';

// Static, client-only build. Output in dist/ is served by Cloudflare static assets.
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0, // keep fonts/images as cacheable files, never inlined
    sourcemap: false,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
