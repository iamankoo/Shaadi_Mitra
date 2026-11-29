import { defineConfig, devices } from '@playwright/test';

const PORT = 5199;

// Phase 1 runs against the dev server because the type specimen (#/dev/specimen) and direct
// module access used by the storage tests exist only in development builds.
// Firefox/WebKit projects are added in Phase 2, when cross-browser rendering is measured.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
