import { expect, test, type Page } from '@playwright/test';
import { POOL_SIZE, SPRITES } from '../../src/features/petals/engine';

/**
 * Falling flowers & leaves (Phase 3 addition): semantics, screen-aware intensity, a single
 * animation loop across route and language changes, pause while hidden, reduced motion,
 * cleanup, no layout shift and a fixed DOM pool. Runs on desktop and mobile Chromium.
 */

const layer = (page: Page) => page.locator('[data-petal-layer]');

async function state(page: Page) {
  return layer(page).evaluate((el) => {
    const imgs = [...el.querySelectorAll('img')];
    return {
      intensity: el.getAttribute('data-intensity'),
      running: el.getAttribute('data-running'),
      loops: Number(el.getAttribute('data-loops')),
      count: Number(el.getAttribute('data-count')),
      max: Number(el.getAttribute('data-max')),
      layers: document.querySelectorAll('[data-petal-layer]').length,
      pool: imgs.length,
      visible: imgs.filter((i) => i.style.visibility === 'visible').length,
      transforms: imgs.filter((i) => i.style.visibility === 'visible').map((i) => i.style.transform),
    };
  });
}

async function openAs(page: Page, lang: 'en' | 'hi', hash: string) {
  await page.goto('/');
  await page.evaluate((l) => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l })), lang);
  await page.goto(`/${hash}`);
  await page.reload();
}

test.describe('falling flowers', () => {
  test('all eight sprites (incl. drop 10, long-stemmed rose) load with their registered proportions', async ({ page }) => {
    await page.goto('/');
    const sizes = await page.evaluate(async (list) => {
      return Promise.all(
        list.map(async ({ src }) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return { src, w: img.naturalWidth, h: img.naturalHeight };
        }),
      );
    }, SPRITES.map((s) => ({ src: s.src })));
    expect(sizes).toHaveLength(8);
    expect(sizes.map((s) => s.src)).toContain('/images/petals/rose-stem-red.webp');
    for (const [i, s] of sizes.entries()) expect(s.w / s.h).toBeCloseTo(SPRITES[i]!.aspect, 2);
  });

  test('decorative layer: hidden from assistive tech, never takes clicks, below the header', async ({ page, isMobile }) => {
    await page.goto('/');
    await expect.poll(async () => (await state(page)).count, { timeout: 8000 }).toBeGreaterThan(0);
    const css = await layer(page).evaluate((el) => {
      const cs = getComputedStyle(el);
      return { pe: cs.pointerEvents, pos: cs.position, z: Number(cs.zIndex), aria: el.getAttribute('aria-hidden') };
    });
    expect(css).toEqual({ pe: 'none', pos: 'fixed', z: 5, aria: 'true' });
    expect(await page.locator('.petal').first().evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    await expect(page.getByRole('img', { name: /./ }).filter({ has: page.locator('.petal') })).toHaveCount(0);

    // Controls stay clickable while petals fall over them.
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    const headerZ = await page.locator(isMobile ? '.bottom-nav' : '.app-header').evaluate((el) => Number(getComputedStyle(el).zIndex));
    expect(headerZ).toBeGreaterThan(5);
  });

  test('intensity follows the screen with one loop and one layer, including language switches', async ({ page }) => {
    await page.goto('/');
    const expectScreen = async (intensity: string) => {
      await expect.poll(async () => (await state(page)).intensity).toBe(intensity);
      const s = await state(page);
      expect(s.layers).toBe(1);
      expect(s.loops).toBeLessThanOrEqual(1);
      expect(s.pool).toBe(POOL_SIZE);
      return s;
    };
    const high = await expectScreen('high');
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    const medium = await expectScreen('medium');
    expect(medium.max).toBeLessThan(high.max);
    await page.goto('/#/templates');
    await expectScreen('medium');
    await page.goto('/#/create');
    const low = await expectScreen('low');
    expect(low.max).toBeLessThan(medium.max);
    // Language switch: same single layer and loop.
    await page.getByRole('group', { name: 'भाषा', exact: true }).getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');
    await expectScreen('low');
    // After settling, the count respects the screen's limit.
    await page.waitForTimeout(12000);
    expect((await state(page)).count).toBeLessThanOrEqual(low.max);
  });

  test('a screen with the effect off leaves no particles and no running loop', async ({ page }) => {
    await openAs(page, 'en', '#/');
    await expect.poll(async () => (await state(page)).count, { timeout: 8000 }).toBeGreaterThan(0);
    await page.goto('/#/dev/pdf-lab'); // dev tool: intensity 'off'
    await expect.poll(async () => (await state(page)).intensity).toBe('off');
    const s = await state(page);
    expect(s).toMatchObject({ running: 'false', loops: 0, count: 0, visible: 0 });
    await page.goto('/#/');
    await expect.poll(async () => (await state(page)).running).toBe('true');
    expect((await state(page)).loops).toBe(1);
  });

  test('pauses while the tab is hidden and resumes when visible', async ({ page }) => {
    await page.goto('/');
    await expect.poll(async () => (await state(page)).count, { timeout: 8000 }).toBeGreaterThan(2);
    const setHidden = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await setHidden(true);
    expect((await state(page)).running).toBe('false');
    expect((await state(page)).loops).toBe(0);
    const frozen = (await state(page)).transforms;
    await page.waitForTimeout(700);
    expect((await state(page)).transforms).toEqual(frozen);
    await setHidden(false);
    expect((await state(page)).running).toBe('true');
    expect((await state(page)).loops).toBe(1);
    await page.waitForTimeout(500);
    expect((await state(page)).transforms).not.toEqual(frozen);
  });

  test('reduced motion: no continuous animation, and it reacts when the setting changes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForTimeout(1500);
    let s = await state(page);
    expect(s).toMatchObject({ running: 'false', loops: 0, count: 0, visible: 0 });
    expect(await layer(page).evaluate((el) => getComputedStyle(el).display)).toBe('none');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect.poll(async () => (await state(page)).count, { timeout: 8000 }).toBeGreaterThan(0);
    expect((await state(page)).running).toBe('true');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(async () => (await state(page)).count).toBe(0);
    s = await state(page);
    expect(s).toMatchObject({ running: 'false', loops: 0, visible: 0 });
  });

  test('no layout shift, no horizontal scroll, fixed DOM pool, inside the viewport after resize', async ({ page, isMobile }) => {
    await openAs(page, 'hi', '#/');
    await page.evaluate(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: 'layout-shift' });
    });
    await page.waitForTimeout(4000);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.001);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect((await state(page)).pool).toBe(POOL_SIZE);
    expect(await page.locator('.petal').count()).toBe(POOL_SIZE);

    if (!isMobile) {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.waitForTimeout(300);
      const lefts = await layer(page).evaluate((el) =>
        [...el.querySelectorAll('img')].filter((i) => i.style.visibility === 'visible').map((i) => i.getBoundingClientRect().left),
      );
      for (const l of lefts) expect(l).toBeLessThan(320 + 60); // sway may reach slightly past the edge, clipped by the layer
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  });
});
