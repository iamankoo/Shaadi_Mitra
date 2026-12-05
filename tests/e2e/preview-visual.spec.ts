import { expect, test } from '@playwright/test';
import { LANGS } from '../../src/state/schema';
import { TEMPLATES } from '../../src/templates/registry';
import { maximalDoc, minimalDoc } from './helpers/biodata';

/**
 * Phase 5 visual baselines of the A4 page: every template × EN/HI × data × photo (the complete
 * 32-way matrix). The 16 the roadmap puts up for owner approval are named `approval-…` (minimal
 * data without photo, maximal data with photo — both data extremes and both photo states for
 * each template and language); the other two combinations are `extra-…`.
 *
 * The clock is fixed so the derived age never changes. Captured at a 512 px viewport, where the
 * page is shown about 480 px wide.
 */
const NOW = new Date('2026-12-04T10:00:00.000Z');

const VARIANTS = [
  { name: 'approval', data: 'minimal', photo: false },
  { name: 'approval', data: 'maximal', photo: true },
  { name: 'extra', data: 'minimal', photo: true },
  { name: 'extra', data: 'maximal', photo: false },
] as const;

test.describe('A4 page visual baselines', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'one reference engine; the viewport is set here');
  });
  test.use({ viewport: { width: 512, height: 1100 }, contextOptions: { reducedMotion: 'reduce' } });

  for (const template of TEMPLATES) {
    for (const lang of LANGS) {
      for (const v of VARIANTS) {
        const id = `${v.name}-${template.id}-${lang}-${v.data}-${v.photo ? 'photo' : 'nophoto'}`;
        test(id, async ({ page }) => {
          await page.clock.setFixedTime(NOW);
          const doc = (v.data === 'minimal' ? minimalDoc : maximalDoc)(lang, template.id, NOW);
          await page.goto('/');
          await page.evaluate(
            ([l, d]) => {
              localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l }));
              localStorage.setItem('shaadi-mitra:document', JSON.stringify(d));
            },
            [lang, doc] as const,
          );
          await page.goto('/#/create');
          await page.reload();
          await expect(page.locator('[data-biodata-page]')).toBeAttached();
          if (v.photo) {
            await page.evaluate(async () => {
              const store = await import(/* @vite-ignore */ '/src/state/store.ts' as string);
              await store.setPhoto(await (await fetch('/images/home/hero-couple.webp')).blob());
            });
            await expect(page.locator('.bio__photo')).toBeAttached();
          }
          await page.locator('#tab-preview').click();
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.querySelectorAll<HTMLImageElement>('[data-biodata-page] img')].map((i) => i.decode()));
          });
          const content = page.locator('[data-bio-content]');
          await expect(content).toHaveAttribute('data-overflow', 'false'); // realistic maximal data fits
          // Fixed app chrome must never overlap the captured page.
          await page.addStyleTag({ content: '.app-header, .bottom-nav, .builder-tabs { visibility: hidden !important; }' });
          await expect(page.getByTestId('preview-sheet')).toHaveScreenshot(`${id}.png`, {
            animations: 'disabled',
            maxDiffPixelRatio: 0.002,
          });
        });
      }
    }
  }
});
