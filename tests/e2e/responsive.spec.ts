import { expect, test, type Page } from '@playwright/test';

/**
 * Responsive requirement (owner decision D21): every screen must work from 320px phones to
 * 1920px+ desktops, in Hindi and English — no horizontal overflow, nothing clipped or
 * overlapping, 44px touch targets, undistorted images.
 *
 * Each phase extends SCREENS with the screens it builds. Runs once (desktop-chromium project)
 * because it sets its own viewports.
 */

export const VIEWPORTS = [
  { name: 'phone-320', width: 320, height: 640 },
  { name: 'phone-375', width: 375, height: 812 },
  { name: 'phone-412', width: 412, height: 915 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
] as const;

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
] as const;

const SCREENS = [
  { name: 'splash', hash: '#/welcome', selector: '[data-screen="splash"]', chooseLanguage: false },
  { name: 'home', hash: '#/', selector: '[data-screen="home"]', chooseLanguage: true },
  { name: 'editor', hash: '#/create', selector: '[data-screen="editor"]', chooseLanguage: true },
  // Phase 2: export controls (Download PDF / Print / Save as PDF) and the scaled A4 preview.
  { name: 'pdf-lab', hash: '#/dev/pdf-lab', selector: '[data-screen="dev-pdf-lab"]', chooseLanguage: true },
] as const;

interface LayoutReport {
  scrollOverflow: number;
  offscreen: string[];
  smallTargets: string[];
  distortedImages: string[];
  overlaps: string[];
}

/** Collects layout problems on the current page. */
async function inspectLayout(page: Page): Promise<LayoutReport> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));
    const vw = document.documentElement.clientWidth;
    const describe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''}`;
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.visually-hidden');
    };

    const offscreen: string[] = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 0.5 || r.left < -0.5) offscreen.push(`${describe(el)} [${Math.round(r.left)}→${Math.round(r.right)} of ${vw}]`);
    }

    const smallTargets: string[] = [];
    for (const el of document.querySelectorAll('button, [role="button"], input, select, textarea, .brand, nav a')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) smallTargets.push(`${describe(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }

    const distortedImages: string[] = [];
    for (const img of document.images) {
      if (!visible(img) || !img.naturalWidth) continue;
      const r = img.getBoundingClientRect();
      const cs = getComputedStyle(img);
      if (cs.objectFit === 'cover' || cs.objectFit === 'contain') continue; // aspect kept by object-fit
      const natural = img.naturalWidth / img.naturalHeight;
      const shown = r.width / r.height;
      if (Math.abs(shown / natural - 1) > 0.02) distortedImages.push(`${img.src.split('/').pop()} ${natural.toFixed(3)} vs ${shown.toFixed(3)}`);
    }

    // Header parts must never overlap each other.
    const overlaps: string[] = [];
    const brand = document.querySelector('.brand')?.getBoundingClientRect();
    const sw = document.querySelector('.lang-switch')?.getBoundingClientRect();
    if (brand && sw && brand.right > sw.left + 0.5 && brand.left < sw.right && brand.bottom > sw.top && brand.top < sw.bottom) {
      overlaps.push(`brand ${Math.round(brand.right)} overlaps switch ${Math.round(sw.left)}`);
    }

    return {
      scrollOverflow: document.documentElement.scrollWidth - vw,
      offscreen,
      smallTargets,
      distortedImages,
      overlaps,
    };
  });
}

test.describe('responsive layout (D21)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'viewports are set per test');
  });

  for (const vp of VIEWPORTS) {
    for (const lang of LANGS) {
      test(`${vp.name} · ${lang.code}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const screen of SCREENS) {
          // Fresh state per screen so the splash is shown when expected.
          await page.goto('/');
          await page.evaluate(() => localStorage.clear());
          await page.goto('/');
          if (screen.chooseLanguage) {
            await page.getByRole('button', { name: lang.label, exact: true }).click();
          } else if (lang.code === 'hi') {
            // Splash is pre-choice; view it with Hindi document language set by a prior choice.
            await page.evaluate(() => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: 'hi' })));
          }
          await page.goto(`/${screen.hash}`);
          await page.reload(); // a hash change alone does not re-read saved preferences
          await expect(page.locator(screen.selector)).toBeVisible();
          await expect(page.locator('html')).toHaveAttribute('lang', lang.code === 'hi' ? 'hi-IN' : 'en-IN');

          const report = await inspectLayout(page);
          const where = `${screen.name} @ ${vp.name} (${lang.code})`;
          expect(report.scrollOverflow, `${where}: horizontal scroll`).toBeLessThanOrEqual(0);
          expect(report.offscreen, `${where}: content outside the viewport`).toEqual([]);
          expect(report.smallTargets, `${where}: touch targets under 44px`).toEqual([]);
          expect(report.distortedImages, `${where}: distorted images`).toEqual([]);
          expect(report.overlaps, `${where}: overlapping header parts`).toEqual([]);

          if (vp.width <= 412 || vp.width >= 1920) {
            await page.screenshot({ path: testInfo.outputPath(`${screen.name}-${vp.name}-${lang.code}.png`), fullPage: true });
          }
        }
      });
    }
  }

  test('long unbroken user text never causes horizontal scroll at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.evaluate(() => {
      const p = document.createElement('p');
      p.textContent = 'क्षत्रियक्षत्रियक्षत्रियक्षत्रियक्षत्रियक्षत्रिय' + 'A'.repeat(120);
      document.querySelector('[data-screen="home"]')!.append(p);
    });
    const report = await inspectLayout(page);
    expect(report.scrollOverflow).toBeLessThanOrEqual(0);
  });
});
