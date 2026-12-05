/** Phase 5: the four template definitions and their page geometry. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { TEMPLATE_IDS } from '../../src/state/schema';
import { PAGE, TEMPLATES, contentRect, getTemplate } from '../../src/templates/registry';

const file = (url: string) => join('public', ...url.split('/').filter(Boolean));

describe('template registry', () => {
  it('has exactly the four original templates, in order, one per original asset (D6)', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual([...TEMPLATE_IDS]);
    expect(TEMPLATES.map((t) => t.sourceAsset)).toEqual(['template 1.png', 'template 2.png', 'template 3.png', 'template 4.png']);
    for (const t of TEMPLATES) expect(existsSync(join('assets', t.sourceAsset)), t.sourceAsset).toBe(true);
  });

  it('uses the owner-approved names in both languages (D19)', () => {
    expect(TEMPLATES.map((t) => t.name.en)).toEqual(['Shubh Aarambh', 'Royal Maroon', 'Royal Dark Plain', 'Royal Dark Traditional']);
    expect(TEMPLATES.map((t) => t.name.hi)).toEqual(['शुभ आरंभ', 'रॉयल मरून', 'रॉयल डार्क सादा', 'रॉयल डार्क पारंपरिक']);
    for (const t of TEMPLATES) expect([t.name.en, t.name.hi]).toEqual([en.templates[t.id].name, hi.templates[t.id].name]);
  });

  it('points at existing derived artwork (screen, print, thumbnail)', () => {
    for (const t of TEMPLATES) for (const url of [t.art.screen, t.art.print, t.art.thumb]) expect(existsSync(file(url)), url).toBe(true);
  });

  it('is two light and two dark designs with a full palette of hex colours', () => {
    expect(TEMPLATES.map((t) => t.tone)).toEqual(['light', 'light', 'dark', 'dark']);
    for (const t of TEMPLATES) for (const [k, v] of Object.entries(t.palette)) expect(v, `${t.id} ${k}`).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('keeps readable contrast between every text colour and its page colour (≥ 4.5 : 1)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    for (const t of TEMPLATES) {
      for (const key of ['title', 'heading', 'label', 'value'] as const) {
        const [hi_, lo] = [lum(t.palette[key]), lum(t.palette.page)].sort((a, b) => b - a);
        expect((hi_! + 0.05) / (lo! + 0.05), `${t.id} ${key}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('falls back to the default design for an unknown id', () => {
    expect(getTemplate('nope' as never).id).toBe('template-1');
  });
});

describe('page geometry', () => {
  it('is A4: 210 × 297 mm', () => {
    expect(PAGE).toEqual({ widthMm: 210, heightMm: 297 });
    expect(PAGE.widthMm / PAGE.heightMm).toBeCloseTo(210 / 297, 10);
  });

  it('keeps every safe area on the page, below any painted header, with room for text and photo', () => {
    for (const t of TEMPLATES) {
      const r = contentRect(t);
      expect(r.x, t.id).toBeGreaterThan(0);
      expect(r.y).toBeGreaterThan(0);
      expect(r.x + r.width).toBeLessThan(PAGE.widthMm);
      expect(r.y + r.height).toBeLessThan(PAGE.heightMm);
      expect(r.width).toBeGreaterThanOrEqual(155);
      expect(r.height).toBeGreaterThanOrEqual(215);
      if (t.artworkHeader) expect(r.y, `${t.id} header`).toBeGreaterThan(t.artworkHeader.bottomMm + 2);
      // Photo beside the personal details: label + value columns still have space.
      expect(r.width - t.photo.widthMm - 5 - t.labelWidthMm, `${t.id} value column`).toBeGreaterThanOrEqual(65);
      expect(t.photo.offsetTopMm + t.photo.heightMm).toBeLessThan(r.height / 2);
    }
  });

  it('describes the header only for the two templates whose artwork has one', () => {
    expect(TEMPLATES.map((t) => t.artworkHeader !== null)).toEqual([true, false, false, true]);
  });

  // The real check that text can never overlap the artwork: measure the pixels.
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s: no border, corner ornament or header ink inside the safe area', async (_id, t) => {
    const { data, info } = await sharp(file(t.art.screen)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const pxPerMm = info.width / PAGE.widthMm;
    const page = [1, 3, 5].map((i) => parseInt(t.palette.page.slice(i, i + 2), 16));
    const r = contentRect(t);
    let ink = 0;
    for (let y = Math.ceil(r.y * pxPerMm); y < Math.floor((r.y + r.height) * pxPerMm); y += 2) {
      for (let x = Math.ceil(r.x * pxPerMm); x < Math.floor((r.x + r.width) * pxPerMm); x += 2) {
        const i = (y * info.width + x) * 3;
        // > 60 grey levels from the page colour = artwork (template 1's faint watermark stays below).
        if (Math.max(Math.abs(data[i]! - page[0]!), Math.abs(data[i + 1]! - page[1]!), Math.abs(data[i + 2]! - page[2]!)) > 60) ink++;
      }
    }
    expect(ink).toBe(0);
  }, 60_000);
});
