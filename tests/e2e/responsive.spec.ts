import { expect, test, type Page } from '@playwright/test';
import { createEmptyDocument } from '../../src/state/schema';
import { maximalDoc } from './helpers/biodata';

/**
 * Responsive requirement (owner decision D21): every screen must work from 320px phones to
 * 1920px+ desktops, in Hindi and English — no horizontal overflow, nothing clipped or
 * overlapping, 44px touch targets, undistorted images.
 *
 * Each phase extends SCREENS with the screens it builds. Runs once (desktop-chromium project)
 * because it sets its own viewports.
 *
 * Viewports: the 8 from Phases.md plus the Phase 3 brief's 360, 390, 414 and 1280 px.
 */

export const VIEWPORTS = [
  { name: 'phone-320', width: 320, height: 640 },
  { name: 'phone-360', width: 360, height: 740 },
  { name: 'phone-375', width: 375, height: 812 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'phone-412', width: 412, height: 915 },
  { name: 'phone-414', width: 414, height: 896 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
] as const;

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
] as const;

/** A complete, valid biodata (realistic long Hindi values) used to reach form step 2. */
function seedDocument(withFamily: boolean) {
  const d = createEmptyDocument('en');
  d.personal = {
    ...d.personal,
    name: 'प्रियंका क्षत्रिय सिंह राठौड़',
    gender: 'female',
    dateOfBirth: '1997-03-14',
    religion: 'हिन्दू',
    height: { feet: 5, inches: 4 },
    complexion: 'गेहुँआ सांवला',
    education: 'एम.बी.ए. (वित्त), दिल्ली विश्वविद्यालय',
    occupation: 'सीनियर मैनेजर',
    contactNumber: '+91 98765 43210',
  };
  if (withFamily) {
    d.family = { ...d.family, fatherName: 'श्री रामेश्वर प्रसाद सिंह राठौड़', motherName: 'श्रीमती सुनीता देवी', sisters: '1', brothers: '0', address: 'मकान नं. 12, गांधी नगर, जयपुर, राजस्थान - 302015' };
  }
  return d;
}

const SCREENS = [
  { name: 'splash', hash: '#/welcome', selector: '[data-screen="splash"]', chooseLanguage: false },
  { name: 'home', hash: '#/', selector: '[data-screen="home"]', chooseLanguage: true },
  // Phase 3: the gallery section reached from the navigation.
  { name: 'templates', hash: '#/templates', selector: '[data-screen="home"]', chooseLanguage: true },
  { name: 'editor', hash: '#/create', selector: '[data-screen="editor"]', chooseLanguage: true },
  // Phase 4: the two form steps, empty and with every validation message showing.
  { name: 'form-personal', hash: '#/create', selector: '[data-screen="editor"][data-step="1"]', chooseLanguage: true, form: true },
  { name: 'form-personal-errors', hash: '#/create', selector: '[data-screen="editor"][data-step="1"]', chooseLanguage: true, form: true, submit: true },
  { name: 'form-family', hash: '#/create/family', selector: '[data-screen="editor"][data-step="2"]', chooseLanguage: true, form: true, seed: 'personal' },
  { name: 'form-family-errors', hash: '#/create/family', selector: '[data-screen="editor"][data-step="2"]', chooseLanguage: true, form: true, seed: 'personal', submit: true },
  { name: 'form-family-filled', hash: '#/create/family', selector: '[data-screen="editor"][data-step="2"]', chooseLanguage: true, form: true, seed: 'family' },
  // Phase 5: the builder with a full biodata — the preview panel, and the "content too long" state.
  { name: 'builder-preview', hash: '#/create', selector: '[data-screen="editor"]', chooseLanguage: true, form: true, builder: 'full' },
  { name: 'builder-too-long', hash: '#/create', selector: '[data-screen="editor"]', chooseLanguage: true, form: true, builder: 'long' },
  // Phase 2: export controls (Download PDF / Print / Save as PDF) and the scaled A4 preview.
  { name: 'pdf-lab', hash: '#/dev/pdf-lab', selector: '[data-screen="dev-pdf-lab"]', chooseLanguage: true },
] as const;

interface LayoutReport {
  scrollOverflow: number;
  offscreen: string[];
  smallTargets: string[];
  distortedImages: string[];
  overlaps: string[];
  clipped: string[];
  nav: { top: boolean; bottom: boolean };
  badCards: string[];
}

/** Collects layout problems on the current page (whole document, not just the viewport). */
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
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.visually-hidden') && !el.closest('[aria-hidden="true"]');
    };
    // Decorative ornaments are allowed to bleed off the edges (they are clipped by their section).
    const decorative = (el: Element) => !!el.closest('.splash__decor, .hero__mandala, .bottom-cta__leaf, .hero__arch-defs');

    const offscreen: string[] = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el) || decorative(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 0.5 || r.left < -0.5) offscreen.push(`${describe(el)} [${Math.round(r.left)}→${Math.round(r.right)} of ${vw}]`);
    }

    const smallTargets: string[] = [];
    for (const el of document.querySelectorAll('button, [role="button"], input, select, textarea, .brand, nav a, a.btn, summary')) {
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
      if (cs.transform !== 'none') continue; // rotated/mirrored ornaments: rect is the rotated box
      const natural = img.naturalWidth / img.naturalHeight;
      const shown = r.width / r.height;
      if (Math.abs(shown / natural - 1) > 0.02) distortedImages.push(`${img.src.split('/').pop()} ${natural.toFixed(3)} vs ${shown.toFixed(3)}`);
    }

    // Header parts must never overlap each other.
    const overlaps: string[] = [];
    const hit = (a: DOMRect, b: DOMRect) => a.right > b.left + 0.5 && a.left < b.right - 0.5 && a.bottom > b.top + 0.5 && a.top < b.bottom - 0.5;
    const brand = document.querySelector('.brand')?.getBoundingClientRect();
    const sw = document.querySelector('.lang-switch')?.getBoundingClientRect();
    const topNav = document.querySelector('.top-nav');
    const tn = topNav && visible(topNav) ? topNav.getBoundingClientRect() : null;
    if (brand && sw && hit(brand, sw)) overlaps.push(`brand ${Math.round(brand.right)} overlaps switch ${Math.round(sw.left)}`);
    if (tn && brand && hit(tn, brand)) overlaps.push('top nav overlaps brand');
    if (tn && sw && hit(tn, sw)) overlaps.push('top nav overlaps language switch');
    // Feature items and template cards must not overlap their neighbours.
    for (const sel of ['.features__item', '.gallery__grid > li', '.hero__copy, .hero__photo-wrap']) {
      const els = [...document.querySelectorAll(sel)].filter(visible);
      for (let i = 0; i < els.length; i++) {
        for (let j = i + 1; j < els.length; j++) {
          if (hit(els[i]!.getBoundingClientRect(), els[j]!.getBoundingClientRect())) overlaps.push(`${describe(els[i]!)} overlaps ${describe(els[j]!)}`);
        }
      }
    }

    // Text inside controls and headings must not be cut off (Hindi in buttons especially).
    const clipped: string[] = [];
    for (const el of document.querySelectorAll('button, .btn, nav a, .lang-switch__option, h1, h2, .template-card__name, .template-card__badge, .features__text, summary, .field__label, .field__hint, .field__error, .choice, .progress__step, .save-status, .builder-tabs__tab, .template-picker__name, .preview__warning, .preview__note, .preview__design')) {
      if (!visible(el)) continue;
      // Glyph ascenders/descenders may exceed a tight line box by a pixel or two without being
      // cut; vertical overflow counts when the element clips it or when a whole line spills out.
      const cs = getComputedStyle(el);
      const clips = cs.overflowY !== 'visible' || cs.overflowX !== 'visible';
      const vSpill = el.scrollHeight - el.clientHeight;
      if (el.scrollWidth > el.clientWidth + 1 || (clips ? vSpill > 1 : vSpill > 4)) {
        clipped.push(`${describe(el)} "${(el.textContent ?? '').trim().slice(0, 30)}" ${el.scrollWidth}/${el.clientWidth}×${el.scrollHeight}/${el.clientHeight}`);
      }
    }

    // Template cards keep A4 proportions.
    const badCards: string[] = [];
    for (const frame of document.querySelectorAll('.template-card__frame')) {
      const r = frame.getBoundingClientRect();
      if (!r.width) continue;
      if (Math.abs(r.width / r.height - 210 / 297) > 0.01) badCards.push(`${(r.width / r.height).toFixed(3)}`);
    }

    const shown = (sel: string) => {
      const el = document.querySelector(sel);
      return !!el && getComputedStyle(el).display !== 'none';
    };
    return {
      scrollOverflow: document.documentElement.scrollWidth - vw,
      offscreen,
      smallTargets,
      distortedImages,
      overlaps,
      clipped,
      nav: { top: shown('.top-nav'), bottom: shown('.bottom-nav') },
      badCards,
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
          if ('seed' in screen) {
            // Let the autosave of the language choice finish first, or its pagehide flush would
            // overwrite the seeded draft during the reload below.
            await page.waitForTimeout(600);
            await page.evaluate((doc) => localStorage.setItem('shaadi-mitra:document', JSON.stringify(doc)), seedDocument(screen.seed === 'family'));
            // Reload so the app reads the seeded draft; opening #/create/family from a page that
            // still holds the empty draft would (correctly) send the user back to step 1.
            await page.reload();
          }
          if ('builder' in screen) {
            await page.waitForTimeout(600);
            const doc = maximalDoc(lang.code, 'template-4');
            if (screen.builder === 'long') doc.family.address = Array.from({ length: 60 }, (_, i) => `Line ${i}`).join('\n').slice(0, 500);
            await page.evaluate((d) => localStorage.setItem('shaadi-mitra:document', JSON.stringify(d)), doc);
            await page.reload();
          }
          await page.goto(`/${screen.hash}`);
          await page.reload(); // a hash change alone does not re-read saved preferences
          await expect(page.locator(screen.selector)).toBeVisible();
          if ('submit' in screen) {
            await page.locator('[data-screen="editor"] form button[type="submit"]').click();
            await expect(page.locator('.field__error:not([hidden])').first()).toBeVisible();
          }
          await expect(page.locator('html')).toHaveAttribute('lang', lang.code === 'hi' ? 'hi-IN' : 'en-IN');

          if ('builder' in screen) {
            // Split view only from 1024 px; below it, tabs (and here, the Preview one).
            await expect(page.getByRole('tablist')).toHaveCount(vp.width >= 1024 ? 0 : 1);
            if (vp.width < 1024) await page.locator('#tab-preview').click();
            const sheet = page.getByTestId('preview-sheet');
            await expect(sheet).toBeVisible();
            await expect(page.locator('#name')).toBeVisible({ visible: vp.width >= 1024 });
            await page.evaluate(() => document.fonts.ready);
            await expect(page.locator('[data-bio-content]')).toHaveAttribute('data-overflow', String(screen.builder === 'long'));
            await expect(page.getByTestId('overflow-warning')).toHaveCount(screen.builder === 'long' ? 1 : 0);
            const box = (await sheet.boundingBox())!;
            expect(Math.abs(box.width / box.height - 210 / 297), `A4 ratio @ ${vp.name}`).toBeLessThan(0.002);
            expect(await page.locator('[data-biodata-page]').evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]), 'never reflowed').toEqual([794, 1123]);
          }

          const report = await inspectLayout(page);
          const where = `${screen.name} @ ${vp.name} (${lang.code})`;
          expect(report.scrollOverflow, `${where}: horizontal scroll`).toBeLessThanOrEqual(0);
          expect(report.offscreen, `${where}: content outside the viewport`).toEqual([]);
          expect(report.smallTargets, `${where}: touch targets under 44px`).toEqual([]);
          expect(report.distortedImages, `${where}: distorted images`).toEqual([]);
          expect(report.overlaps, `${where}: overlapping parts`).toEqual([]);
          expect(report.clipped, `${where}: clipped text`).toEqual([]);
          expect(report.badCards, `${where}: template cards not A4`).toEqual([]);
          if (screen.name !== 'splash') {
            // Mobile bottom tab bar below 1024 px, top navigation from 1024 px (Phases.md).
            expect(report.nav, `${where}: navigation mode`).toEqual(vp.width >= 1024 ? { top: true, bottom: false } : { top: false, bottom: true });
          }

          if ('form' in screen && (vp.width === 320 || vp.width === 1920)) {
            const dir = 'builder' in screen ? 'phase-5-evidence' : 'phase-4-evidence';
            // Phase 4 evidence (git-ignored): the form steps at the narrowest and widest viewport.
            await page.screenshot({ path: `${dir}/screens/${screen.name}-${vp.name}-${lang.code}.png`, fullPage: true });
          }
          if (vp.width <= 414 || vp.width >= 1920 || vp.width === 768) {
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
