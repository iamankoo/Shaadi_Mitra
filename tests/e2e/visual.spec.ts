import { expect, test } from '@playwright/test';

/**
 * Phase 3 visual baselines (Phases.md): splash and homepage at the mockups' sizes — desktop
 * 1672 × 941 and mobile 412 × 915 — in English and Hindi. Baselines live next to this file
 * (`visual.spec.ts-snapshots/`) and are reviewed by the owner against the mockups before they
 * are approved; regenerate with `npx playwright test visual --update-snapshots` only on purpose.
 * Runs once (desktop-chromium) because it sets its own viewports.
 */
const SIZES = [
  { name: 'desktop', width: 1672, height: 941 },
  { name: 'mobile', width: 412, height: 915 },
] as const;

test.describe('visual baselines', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'viewports are set per test');
  });

  for (const size of SIZES) {
    for (const lang of ['en', 'hi'] as const) {
      for (const screen of [
        { name: 'splash', hash: '#/welcome' },
        { name: 'home', hash: '#/' },
      ]) {
        test(`${screen.name} · ${size.name} · ${lang}`, async ({ page }) => {
          await page.setViewportSize({ width: size.width, height: size.height });
          // The falling-flowers layer is random by design; with reduced motion it is off, so the
          // approved static baselines are compared exactly (petals have their own spec).
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto('/');
          await page.evaluate((l) => {
            localStorage.clear();
            localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l }));
          }, lang);
          await page.goto(`/${screen.hash}`);
          await page.reload();
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
          });
          await expect(page).toHaveScreenshot(`${screen.name}-${size.name}-${lang}.png`, { animations: 'disabled', maxDiffPixelRatio: 0.01 });
        });
      }
    }
  }
});
