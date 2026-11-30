import { defineConfig, devices } from '@playwright/test';

const DEV_PORT = 5199;
const LAB_PORT = 5299;
const LAB_URL = `http://localhost:${LAB_PORT}`;

/**
 * Two servers:
 *  - the dev server, for the Phase 1 foundation/responsive specs (they use the dev-only type
 *    specimen and import store modules directly);
 *  - the production-minified "lab" build (`npm run build:lab`) served by `vite preview` with the
 *    production Content-Security-Policy, for the Phase 2 PDF specs.
 *
 * PDF specs run per engine. Firefox and WebKit are Playwright's builds (WebKit on Windows is not
 * Safari — it shares the engine but not Apple's text stack). Pixel 7 / iPhone 15 are emulation
 * (viewport, touch, DPR, user agent) on desktop engines, not real devices. Installed Chrome and
 * Edge are opt-in with PDF_CHANNELS=1.
 */
const pdf = { testMatch: /pdf\.spec\.ts/, use: { baseURL: LAB_URL } };
const channels = process.env.PDF_CHANNELS === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${DEV_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', testIgnore: /pdf\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-chromium', testIgnore: /pdf\.spec\.ts/, use: { ...devices['Pixel 7'] } },
    // Phase 3 site behaviour in the other engines (Playwright builds; WebKit on Windows is not Safari).
    { name: 'site-firefox', testMatch: /site\.spec\.ts/, use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } } },
    { name: 'site-webkit', testMatch: /site\.spec\.ts/, use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
    { name: 'site-iphone15-emulated', testMatch: /site\.spec\.ts/, use: { ...devices['iPhone 15'] } },

    { name: 'pdf-chromium', ...pdf, use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 }, ...pdf.use } },
    { name: 'pdf-firefox', ...pdf, use: { ...devices['Desktop Firefox'], viewport: { width: 1920, height: 1080 }, ...pdf.use } },
    { name: 'pdf-webkit', ...pdf, use: { ...devices['Desktop Safari'], viewport: { width: 1920, height: 1080 }, ...pdf.use } },
    { name: 'pdf-pixel7-emulated', ...pdf, use: { ...devices['Pixel 7'], ...pdf.use } },
    { name: 'pdf-iphone15-emulated', ...pdf, use: { ...devices['iPhone 15'], ...pdf.use } },
    ...(channels
      ? [
          { name: 'pdf-chrome', ...pdf, use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1920, height: 1080 }, ...pdf.use } },
          { name: 'pdf-msedge', ...pdf, use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: { width: 1920, height: 1080 }, ...pdf.use } },
        ]
      : []),
  ],
  webServer: [
    {
      command: `npx vite --port ${DEV_PORT} --strictPort`,
      url: `http://localhost:${DEV_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run build:lab && npx vite preview --outDir dist-lab --port ${LAB_PORT} --strictPort`,
      url: LAB_URL,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
