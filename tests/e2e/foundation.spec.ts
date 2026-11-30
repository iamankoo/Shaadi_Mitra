import { expect, test, type Page } from '@playwright/test';

// Phase 1 foundation checks in a real browser: language entry + switch, persistence across
// reloads (localStorage + IndexedDB), storage failure handling, fonts and Devanagari shaping,
// and that nothing is requested from any other origin (D8).

const STORE = '/src/state/store.ts';

async function chooseLanguage(page: Page, lang: 'English' | 'हिन्दी') {
  await page.goto('/');
  await page.getByRole('button', { name: lang, exact: true }).click();
}

test.describe('language entry and switch (requirement 1, D1, D2)', () => {
  test('first visit asks for a language; the choice persists across reloads', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-screen="splash"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'हिन्दी', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(page).toHaveTitle(/शादी मित्र/);

    await page.reload();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  });

  test('header switch toggles between Hindi and English', async ({ page }) => {
    await chooseLanguage(page, 'English');
    const group = page.getByRole('group', { name: 'Language' });
    await expect(group.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    await group.getByRole('button', { name: 'हिन्दी' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    const hiGroup = page.getByRole('group', { name: 'भाषा' });
    await expect(hiGroup.getByRole('button', { name: 'हिन्दी' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: 'बायोडाटा बनाएं' })).toBeVisible();

    await hiGroup.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');
  });

  test('there is no login, sign-up, account or theme control', async ({ page }) => {
    await chooseLanguage(page, 'English');
    const body = page.locator('body');
    await expect(body).not.toContainText(/log\s?in\s*\/|sign\s?up/i);
    // Precise pattern since Phase 3: the approved template names "Royal Dark Plain/Traditional"
    // (D19) are gallery buttons, not theme controls. Any theme, dark/light-mode toggle, a bare
    // "Dark"/"Light" control, account or profile control still fails this test.
    await expect(page.getByRole('button', { name: /theme|dark\s*mode|light\s*mode|^\s*(dark|light)\s*$|account|profile/i })).toHaveCount(0);
  });
});

test.describe('autosave and restore (requirement 9)', () => {
  test('document and photo survive a full page reload', async ({ page }) => {
    await chooseLanguage(page, 'हिन्दी');

    await page.evaluate(async (storeUrl) => {
      const s = await import(/* @vite-ignore */ storeUrl);
      s.updatePersonal('name', 'अदिति क्षत्रिय');
      s.updatePersonal('dateOfBirth', '1999-02-28');
      s.updateFamily('address', 'श्री नगर, जयपुर');
      s.setTemplate('template-4');
      const ok = await s.setPhoto(new Blob([new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9])], { type: 'image/jpeg' }));
      if (!ok) throw new Error('photo not saved');
      s.flushAutosave();
    }, STORE);

    await page.reload();

    const restored = await page.evaluate(async (storeUrl) => {
      const s = await import(/* @vite-ignore */ storeUrl);
      const photo = await s.loadPhoto();
      return {
        outcome: s.loadOutcome.value,
        name: s.biodata.value.personal.name,
        dob: s.biodata.value.personal.dateOfBirth,
        address: s.biodata.value.family.address,
        template: s.biodata.value.templateId,
        photo: photo ? { type: photo.type, bytes: Array.from(new Uint8Array(await photo.arrayBuffer())) } : null,
      };
    }, STORE);

    expect(restored).toEqual({
      outcome: 'restored',
      name: 'अदिति क्षत्रिय',
      dob: '1999-02-28',
      address: 'श्री नगर, जयपुर',
      template: 'template-4',
      photo: { type: 'image/jpeg', bytes: [0xff, 0xd8, 1, 2, 3, 0xff, 0xd9] },
    });
  });

  test('edits are saved when the tab is hidden, even before the autosave delay', async ({ page }) => {
    await chooseLanguage(page, 'English');
    const saved = await page.evaluate(async (storeUrl) => {
      const s = await import(/* @vite-ignore */ storeUrl);
      s.updatePersonal('name', 'Quick Edit');
      window.dispatchEvent(new PageTransitionEvent('pagehide'));
      return JSON.parse(localStorage.getItem('shaadi-mitra:document') ?? 'null')?.personal?.name;
    }, STORE);
    expect(saved).toBe('Quick Edit');
  });

  test('corrupt saved data shows a notice and the app keeps working', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: 'en' }));
        localStorage.setItem('shaadi-mitra:document', '{broken');
        sessionStorage.setItem('seeded', '1');
      }
    });
    await page.goto('/');
    await expect(page.getByRole('status')).toContainText('could not be read');
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
  });

  test('without storage (private mode) the app warns but still works', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Saving is not available');
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
  });
});

test.describe('fonts and Hindi rendering (Phase 1 exit criterion)', () => {
  const FONTS = [
    ...[400, 500, 600, 700].map((w) => `${w} 24px "Poppins"`),
    ...[400, 500, 600, 700].map((w) => `${w} 24px "Noto Sans Devanagari"`),
  ];

  test('every self-hosted font face loads for Devanagari and Latin text', async ({ page }) => {
    await chooseLanguage(page, 'English');
    await page.goto('/#/dev/specimen');
    await expect(page.locator('[data-screen="dev-specimen"]')).toBeVisible();
    const results = await page.evaluate(async (fonts) => {
      const out: Record<string, number> = {};
      for (const f of fonts) out[f] = (await document.fonts.load(f, 'क्ष Ab')).length;
      for (const f of ['600 24px "Playfair Display"', '700 24px "Playfair Display"', 'italic 400 24px "Playfair Display"']) {
        out[f] = (await document.fonts.load(f, 'Ab')).length;
      }
      return out;
    }, FONTS);
    for (const [font, faces] of Object.entries(results)) expect(faces, font).toBeGreaterThan(0);
  });

  test('conjuncts are shaped (ligated), not drawn as separate letters', async ({ page }) => {
    await chooseLanguage(page, 'English');
    await page.goto('/#/dev/specimen');
    await page.evaluate(() => document.fonts.ready);
    const failures = await page.evaluate(async (fonts) => {
      // A shaped conjunct is one glyph cluster, so it is narrower than its parts drawn apart
      // (half-form/full consonant + following consonant). Unshaped text fails this.
      const pairs: [string, string, string][] = [
        ['क्ष', 'क्', 'ष'],
        ['त्र', 'त्', 'र'],
        ['ज्ञ', 'ज्', 'ञ'],
        ['श्र', 'श्', 'र'],
        ['द्ध', 'द्', 'ध'],
        ['प्र', 'प्', 'र'],
      ];
      const ctx = document.createElement('canvas').getContext('2d')!;
      const bad: string[] = [];
      for (const font of fonts) {
        await document.fonts.load(font, 'क्ष');
        ctx.font = font;
        for (const [conjunct, a, b] of pairs) {
          const whole = ctx.measureText(conjunct).width;
          const apart = ctx.measureText(a).width + ctx.measureText(b).width;
          if (!(whole < apart - 0.5)) bad.push(`${font}: ${conjunct} ${whole.toFixed(1)} vs ${apart.toFixed(1)}`);
        }
      }
      return bad;
    }, FONTS);
    expect(failures).toEqual([]);
  });

  test('Devanagari digits keep their Devanagari shapes in the UI font stack (D4)', async ({ page }) => {
    await chooseLanguage(page, 'English');
    await page.goto('/#/dev/specimen');
    await page.evaluate(() => document.fonts.ready);
    const sameAsLatin = await page.evaluate(async () => {
      const stack = getComputedStyle(document.body).fontFamily;
      await document.fonts.load(`400 40px ${stack}`, '०१२३४५६७८९0123456789');
      const draw = (text: string) => {
        const c = document.createElement('canvas');
        c.width = 80;
        c.height = 60;
        const ctx = c.getContext('2d')!;
        ctx.font = `400 40px ${stack}`;
        ctx.fillText(text, 10, 45);
        return c.toDataURL();
      };
      const pairs = ['०0', '१1', '२2', '३3', '४4', '५5', '६6', '७7', '८8', '९9'];
      return pairs.filter(([dev, lat]) => draw(dev!) === draw(lat!));
    });
    expect(sameAsLatin).toEqual([]);
  });

  test('specimen screenshot for visual review', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'one screenshot is enough');
    await chooseLanguage(page, 'English');
    await page.goto('/#/dev/specimen');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: testInfo.outputPath('type-specimen.png'), fullPage: true });
  });
});

test.describe('privacy (D8)', () => {
  test('no request leaves the local origin', async ({ page, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.origin !== new URL(baseURL!).origin && !url.protocol.startsWith('data') && !url.protocol.startsWith('blob')) {
        foreign.push(r.url());
      }
    });
    await chooseLanguage(page, 'हिन्दी');
    await page.goto('/#/create');
    await page.goto('/#/dev/specimen');
    await page.evaluate(() => document.fonts.ready);
    expect(foreign).toEqual([]);
  });
});
