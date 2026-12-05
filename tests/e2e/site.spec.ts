import { expect, test, type Page } from '@playwright/test';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { TEMPLATE_IDS } from '../../src/state/schema';

/**
 * Phase 3 — splash, language choice, homepage, navigation, template gallery and the
 * Create Biodata entry. Runs on desktop (top navigation) and mobile (bottom tabs) projects.
 */

const STORE = '/src/state/store.ts';
const DICT = { en, hi } as const;

/** Opens the site with a saved language (skips the splash). */
async function openAs(page: Page, lang: 'en' | 'hi', hash = '#/') {
  await page.goto('/');
  await page.evaluate((l) => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l })), lang);
  await page.goto(`/${hash}`);
  await page.reload();
  await expect(page.locator('main')).toBeVisible();
}

/** The visible navigation (top bar on desktop, bottom tabs on mobile). */
function nav(page: Page, isMobile: boolean) {
  return page.locator(isMobile ? '.bottom-nav' : '.top-nav');
}

async function inViewport(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  });
}

test.describe('splash and language choice', () => {
  test('suggests the browser language before a choice', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'hi-IN' });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('[data-screen="splash"]')).toHaveAttribute('lang', 'hi-IN');
    await expect(page.getByText(hi.splash.subtitle)).toBeVisible();
    await expect(page.getByRole('img', { name: hi.app.name })).toBeVisible();
    await ctx.close();
  });

  test('choice is saved; later visits skip the splash; #/welcome still opens it', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await page.goto('/');
    await page.reload();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(hi.home.heroHighlight);
    await page.goto('/#/welcome');
    await expect(page.locator('[data-screen="splash"]')).toBeVisible();
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
  });

  for (const lang of ['en', 'hi'] as const) {
    test(`keyboard only: tab to the ${lang} button, Enter chooses it and the choice persists`, async ({ page, browserName }) => {
      await page.goto('/');
      await expect(page.locator('[data-screen="splash"]')).toBeVisible();
      const label = lang === 'hi' ? 'हिन्दी' : 'English';
      const button = page.getByRole('button', { name: label, exact: true });
      // WebKit (like Safari) only tabs to buttons with Alt+Tab unless full keyboard access is on.
      const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
      for (let i = 0; i < 6 && !(await button.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(key);
      await expect(button).toBeFocused();
      expect(await button.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-screen="home"]')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', lang === 'hi' ? 'hi-IN' : 'en-IN');
      await page.reload();
      await expect(page.locator('[data-screen="home"]')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toContainText(DICT[lang].home.heroHighlight);
    });
  }

  test('a deep link opened before choosing a language continues to that page', async ({ page }) => {
    await page.goto('/#/help');
    await expect(page.locator('[data-screen="splash"]')).toBeVisible();
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.locator('#help')).toBeVisible();
    await expect.poll(() => inViewport(page, '#help')).toBe(true);
  });
});

test.describe('navigation', () => {
  test('every item works; refresh and back/forward keep a consistent state', async ({ page, isMobile }) => {
    await openAs(page, 'en');
    const n = nav(page, isMobile);
    await expect(n).toBeVisible();
    await expect(page.locator(isMobile ? '.top-nav' : '.bottom-nav')).toBeHidden();

    for (const [label, hash, section] of [
      [en.nav.templates, '#/templates', '#templates'],
      [en.nav.features, '#/features', '#features'],
      [en.nav.help, '#/help', '#help'],
    ] as const) {
      await n.getByRole('link', { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`${hash}$`));
      await expect(n.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
      await expect.poll(() => inViewport(page, section)).toBe(true);
    }

    await n.getByRole('link', { name: isMobile ? en.nav.createBiodata : en.nav.createBiodata }).click();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/#\/help$/);
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect.poll(() => inViewport(page, '#help')).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/#\/features$/);
    await page.goForward();
    await page.goForward();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();

    await page.goto('/#/templates');
    await page.reload();
    await expect.poll(() => inViewport(page, '#templates')).toBe(true);
    await n.getByRole('link', { name: en.nav.home }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });

  test('choosing the current section again scrolls back to it', async ({ page, isMobile }) => {
    await openAs(page, 'en', '#/features');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await nav(page, isMobile).getByRole('link', { name: en.nav.features }).click();
    await expect.poll(() => inViewport(page, '#features')).toBe(true);
  });

  test('switching language from the homepage changes the whole page', async ({ page }) => {
    await openAs(page, 'en');
    await page.getByRole('group', { name: en.language.switchLabel }).getByRole('button', { name: hi.language.hindi }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(page).toHaveTitle(hi.meta.title);
    for (const text of [hi.home.heroHighlight, hi.home.popularTitle, hi.help.title, hi.home.ctaBottom, hi.footer.privacy]) {
      await expect(page.getByText(text, { exact: false }).first()).toBeAttached();
    }
  });
});

test.describe('bilingual content', () => {
  for (const lang of ['en', 'hi'] as const) {
    test(`${lang}: no text from the other language leaks into the page`, async ({ page }) => {
      for (const hash of ['#/', '#/create']) {
        await openAs(page, lang, hash);
        await page.locator('details').evaluateAll((ds) => ds.forEach((d) => ((d as HTMLDetailsElement).open = true)));
        const text = await page.evaluate(() => document.body.innerText);
        if (lang === 'hi') {
          // Allowed Latin in the Hindi UI: the English option of the language switch ("EN"
          // below 400 px), product terms used in the approved mockup copy, the brand credit,
          // and numbers.
          const latin = text
            .replace(/English|\bEN\b|PDF|HD|\(Marriage Biodata\)|ARIL Labs|©/g, '')
            .match(/[A-Za-z]{2,}/g);
          expect(latin, `English words in the Hindi ${hash}`).toBeNull();
        } else {
          // The language switch names Hindi in its own script ("हिन्दी", short "हिं" below 400 px).
          const deva = text.replace(/हिन्दी|हिं/g, '').match(/[ऀ-ॿ]+/g);
          expect(deva, `Hindi text in the English ${hash}`).toBeNull();
        }
      }
    });
  }
});

test.describe('template gallery', () => {
  for (const lang of ['en', 'hi'] as const) {
    test(`${lang}: exactly the four approved templates, selectable, saved on this device`, async ({ page }) => {
      await openAs(page, lang, '#/templates');
      const t = DICT[lang];
      const cards = page.locator('.template-card');
      await expect(cards).toHaveCount(4);
      for (const [i, id] of TEMPLATE_IDS.entries()) {
        await expect(cards.nth(i)).toHaveAttribute('data-template', id);
        await expect(cards.nth(i).locator('.template-card__name')).toHaveText(t.templates[id].name);
        await expect(cards.nth(i).locator('img')).toHaveAttribute('src', `/images/templates/${id}-thumb.webp`);
      }
      await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'true');

      await cards.nth(3).click();
      await expect(cards.nth(3)).toHaveAttribute('aria-pressed', 'true');
      await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('.gallery__selected')).toContainText(t.templates['template-4'].name);

      await page.waitForTimeout(600); // autosave debounce (400 ms)
      await page.reload();
      await expect(page.locator('.template-card').nth(3)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('lang', lang === 'hi' ? 'hi-IN' : 'en-IN');
    });
  }

  test('keyboard: tab to a card and choose it with Enter / Space', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard navigation is checked on desktop');
    await openAs(page, 'en', '#/templates');
    const target = page.locator('.template-card[data-template="template-2"]');
    for (let i = 0; i < 40 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(target).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(target).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.locator('.template-card[data-template="template-3"]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Create Biodata entry', () => {
  test('carries the chosen template and language into the next step', async ({ page }) => {
    await openAs(page, 'hi', '#/templates');
    await page.locator('.template-card[data-template="template-3"]').click();
    await page.locator('.hero').getByRole('button', { name: hi.home.ctaCreate }).click();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();
    await expect(page.getByTestId('entry-template-name')).toHaveText(hi.templates['template-3'].name);
    const langGroup = page.getByRole('group', { name: hi.editor.languageHeading });
    await expect(langGroup.getByRole('button', { name: hi.language.hindi })).toHaveAttribute('aria-pressed', 'true');

    // Same document as autosave — no second model.
    const doc = await page.evaluate(async (u) => (await import(/* @vite-ignore */ u)).biodata.value, STORE);
    expect(doc.templateId).toBe('template-3');
    expect(doc.outputLanguage).toBe('hi');

    await langGroup.getByRole('button', { name: hi.language.english }).click();
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByRole('group', { name: hi.editor.languageHeading }).getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('link', { name: hi.editor.changeTemplate }).click();
    await expect(page).toHaveURL(/#\/templates$/);
    await expect.poll(() => inViewport(page, '#templates')).toBe(true);
  });

  test('every Create button leads to step 1 of the details form (Phase 4)', async ({ page }) => {
    await openAs(page, 'en');
    for (const locate of [
      () => page.locator('.hero').getByRole('button', { name: en.home.ctaCreate }),
      () => page.getByRole('button', { name: en.home.ctaBottom }),
    ]) {
      await page.goto('/#/');
      await locate().click();
      await expect(page.locator('[data-screen="editor"]')).toBeVisible();
      await expect(page.getByRole('heading', { name: en.form.personalTitle, level: 2 })).toBeVisible();
      await expect(page.locator('[data-screen="editor"]')).toHaveAttribute('data-step', '1');
    }
    await page.goto('/#/');
    await page.locator('.hero').getByRole('button', { name: en.home.ctaExplore }).click();
    await expect(page).toHaveURL(/#\/templates$/);
  });
});

test.describe('homepage fidelity to the mockups', () => {
  /** Words that are broken over two lines (a mid-word break is a layout defect). */
  const splitWords = (page: Page) =>
    page.evaluate(() => {
      const broken: string[] = [];
      for (const el of document.querySelectorAll('.features__text strong, .features__text span, .template-card__name, .template-card__badge, .hero__actions .btn span, .section-heading h2')) {
        for (const node of el.childNodes) {
          if (node.nodeType !== 3) continue;
          for (const match of node.textContent!.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken.push(match[0]);
          }
        }
      }
      return broken;
    });

  for (const lang of ['en', 'hi'] as const) {
    test(`${lang}: no word is split in the features or template cards at any phone width and up`, async ({ page }) => {
      await openAs(page, lang);
      for (const width of [320, 360, 375, 390, 393, 400, 412, 414, 430, 768, 1024, 1366, 1672]) {
        await page.setViewportSize({ width, height: 915 });
        await page.evaluate(() => document.fonts.ready);
        expect(await splitWords(page), `${width}px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px scroll`).toBeLessThanOrEqual(0);
      }
    });

    test(`${lang}: the homepage does not shift after loading`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'layout-shift entries are only reported by Chromium');
      for (const [width, height] of [[412, 823], [1672, 941]] as const) {
        await page.setViewportSize({ width, height });
        await openAs(page, lang);
        await page.waitForTimeout(1500);
        const total = await page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              let sum = 0;
              new PerformanceObserver((list) => {
                for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) sum += e.value;
              }).observe({ type: 'layout-shift', buffered: true });
              setTimeout(() => resolve(sum), 300);
            }),
        );
        expect(total, `${width}px`).toBeLessThan(0.02);
      }
    });

    test(`${lang}: the four designs and "Create Your Biodata Now" are on the first screen at the mockup sizes`, async ({ page }) => {
      for (const [width, height] of [[1672, 941], [412, 915]] as const) {
        await page.setViewportSize({ width, height });
        await openAs(page, lang);
        await page.evaluate(() => document.fonts.ready);
        const limit = width >= 1024 ? height : (await page.locator('.bottom-nav').boundingBox())!.y;
        for (const target of [page.locator('.gallery__grid'), page.getByRole('button', { name: DICT[lang].home.ctaBottom })]) {
          const box = (await target.boundingBox())!;
          expect(box.y + box.height, `${width}×${height}`).toBeLessThanOrEqual(limit + 0.5);
        }
        await expect(page.locator('.template-card')).toHaveCount(4);
        const tops = await page.locator('.template-card__frame').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        expect(new Set(tops).size, 'four designs in one row').toBe(1);
      }
    });
  }
});

test.describe('resume prompt', () => {
  test('is offered in Hindi too: continue opens the saved draft; cancel keeps it', async ({ page }) => {
    await openAs(page, 'hi');
    await page.evaluate(async (u) => {
      const s = await import(/* @vite-ignore */ u);
      s.updatePersonal('name', 'परीक्षण');
      s.flushAutosave();
    }, STORE);
    await page.reload();
    await expect(page.getByRole('heading', { name: hi.resume.title })).toBeVisible();
    await page.getByRole('button', { name: hi.resume.startNew }).click();
    await expect(page.getByText(hi.common.confirmStartOver)).toBeVisible();
    await page.getByRole('button', { name: hi.common.cancel }).click();
    await page.getByRole('button', { name: hi.resume.continue }).click();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();
    await expect(page.locator('#name')).toHaveValue('परीक्षण');
  });

  test('offers to continue a saved draft, or erase it after confirmation', async ({ page }) => {
    await openAs(page, 'en');
    await expect(page.getByRole('heading', { name: en.resume.title })).toHaveCount(0);
    await page.evaluate(async (u) => {
      const s = await import(/* @vite-ignore */ u);
      s.updatePersonal('name', 'Test User');
      s.flushAutosave();
    }, STORE);
    await page.reload();
    await expect(page.getByRole('heading', { name: en.resume.title })).toBeVisible();

    await page.getByRole('button', { name: en.resume.continue }).click();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();

    await page.goto('/#/');
    await page.getByRole('button', { name: en.resume.startNew }).click();
    await expect(page.getByText(en.common.confirmStartOver)).toBeVisible();
    await page.getByRole('button', { name: en.common.cancel }).click();
    await expect(page.getByRole('heading', { name: en.resume.title })).toBeVisible();

    await page.getByRole('button', { name: en.resume.startNew }).click();
    await page.getByRole('button', { name: en.common.startOver }).click();
    await expect(page.getByText(en.resume.cleared)).toBeVisible();
    const name = await page.evaluate(async (u) => (await import(/* @vite-ignore */ u)).biodata.value.personal.name, STORE);
    expect(name).toBe('');
    await page.reload();
    await expect(page.getByRole('heading', { name: en.resume.title })).toHaveCount(0);
  });
});

test.describe('quality', () => {
  test('no console errors, failed requests or requests to other origins', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) problems.push(`external: ${r.url()}`);
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    for (const hash of ['#/templates', '#/features', '#/help', '#/create', '#/']) {
      await page.goto(`/${hash}`);
      await page.waitForLoadState('networkidle');
    }
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState('networkidle');
    expect(problems).toEqual([]);
  });

  test('no login, sign-up, account or theme controls anywhere (D1)', async ({ page }) => {
    for (const lang of ['en', 'hi'] as const) {
      await openAs(page, lang);
      await expect(page.getByRole('button', { name: /log\s?in|sign\s?up|account|profile|theme|dark mode|light mode|लॉगिन|साइन अप/i })).toHaveCount(0);
      await expect(page.getByRole('link', { name: /log\s?in|sign\s?up|account|profile|लॉगिन|साइन अप/i })).toHaveCount(0);
    }
  });
});
