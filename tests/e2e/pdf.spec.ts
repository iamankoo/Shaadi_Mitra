import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import sharp from 'sharp';
import { sampleBiodata } from '../../src/features/dev/pdf-lab/sample';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import type { Lang } from '../../src/state/schema';
import { pdfBaseName, pdfFileName } from '../../src/utils/filename';
import { containsLoosely, inspectPdf, type PdfInfo } from './helpers/pdf';

/**
 * Phase 2 — PDF methods (Phases.md). Runs against the production-minified lab build with the
 * production CSP. Method I (image "Download PDF") in every engine project; method P (native
 * print) through Chromium's print engine (`page.pdf()` = Print → Save as PDF), the only engine
 * Playwright can print with. Metrics go to test-results/pdf-metrics.jsonl for the report.
 */

const A4 = { w: 595.28, h: 841.89 };
const MAX_BYTES = 3 * 1024 * 1024;
const LANGS: Lang[] = ['hi', 'en'];
const TEMPLATES = ['template-1', 'template-3'] as const;

/** Every user value and the labels that must appear in the PDF, per output language. */
function expectedStrings(lang: Lang): string[] {
  const d = sampleBiodata(lang);
  const L = (lang === 'hi' ? hi : en).biodata;
  return [
    L.title, L.sections.personal, L.sections.family, L.sections.contact,
    L.fields.name, L.fields.dateOfBirth, L.fields.fatherName, L.fields.address,
    d.personal.name, d.personal.religion, d.personal.complexion, d.personal.education,
    d.personal.occupation, d.personal.contactNumber,
    ...Object.values(d.family),
  ];
}

function record(testInfo: TestInfo, data: Record<string, unknown>) {
  const dir = path.join('test-results');
  mkdirSync(dir, { recursive: true });
  appendFileSync(path.join(dir, 'pdf-metrics.jsonl'), JSON.stringify({ project: testInfo.project.name, ...data }) + '\n');
  testInfo.annotations.push({ type: 'metric', description: JSON.stringify(data) });
}

async function openLab(page: Page, lang: Lang, template: string) {
  await page.goto(`/?lang=${lang}&template=${template}#/dev/pdf-lab`);
  await expect(page.locator('[data-biodata-page]')).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
  });
}

/** Clicks Download PDF; returns the saved PDF, its suggested name and the lab's timing. */
async function downloadPdf(page: Page, testInfo: TestInfo, tag: string) {
  const count = await page.getByTestId('lab-result').count();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-pdf').click()]);
  const file = testInfo.outputPath(`${tag}.pdf`);
  await download.saveAs(file);
  await expect(page.getByTestId('lab-result')).toHaveCount(count + 1);
  const result = page.getByTestId('lab-result').first();
  await expect(result).toHaveAttribute('data-ok', 'true');
  return {
    file,
    buf: readFileSync(file),
    suggested: download.suggestedFilename(),
    ms: Number(await result.getAttribute('data-ms')),
  };
}

/**
 * Compares two page images scaled to the same size (greyscale):
 *  - `mean`: mean absolute grey-level difference (0–255);
 *  - `strongPct`: % of pixels differing by > 80 levels — missing or misplaced text shows up here.
 * Calibrated in Phase 2: correct PDFs ≤ 0.47 % (all engines); PDFs with text missing ≥ 1.57 %.
 */
async function imageDiff(a: Buffer, b: Buffer, width = 360): Promise<{ mean: number; strongPct: number }> {
  const height = Math.round(width * Math.SQRT2);
  const grey = (x: Buffer) => sharp(x).resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer();
  const [pa, pb] = await Promise.all([grey(a), grey(b)]);
  let sum = 0;
  let strong = 0;
  for (let i = 0; i < pa.length; i++) {
    const d = Math.abs(pa[i]! - pb[i]!);
    sum += d;
    if (d > 80) strong++;
  }
  return { mean: sum / pa.length, strongPct: (100 * strong) / pa.length };
}
const MAX_MEAN_DIFF = 6;
const MAX_STRONG_PCT = 0.8;

/**
 * Screenshot of the on-screen preview page. The sticky header and (since Phase 3) the fixed
 * mobile tab bar are hidden while capturing, so site chrome never overlaps the page.
 */
function previewShot(page: Page, file?: string): Promise<Buffer> {
  return page.locator('.pdf-lab__scaler').screenshot({
    style: '.app-header, .bottom-nav { visibility: hidden !important; }',
    ...(file ? { path: file } : {}),
  });
}

function pageJpeg(info: PdfInfo): Buffer {
  const img = info.images[0];
  if (!img) throw new Error('no image in PDF');
  return img.data;
}

test.describe('method I — image-based "Download PDF" (primary)', () => {
  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      test(`${lang} · ${template}: exact filename, one A4 page, 300 DPI, matches preview`, async ({ page, browserName }, testInfo) => {
        const origin = new URL(String(testInfo.project.use.baseURL)).origin;
        const external: string[] = [];
        page.on('request', (r) => {
          const u = new URL(r.url());
          if (!['blob:', 'data:'].includes(u.protocol) && u.origin !== origin) external.push(r.url());
        });
        const cspViolations: string[] = [];
        page.on('console', (m) => {
          if (/Content[- ]Security[- ]Policy|CSP/i.test(m.text())) cspViolations.push(m.text());
        });

        // Emulated mid-range phone: 4× CPU slowdown (Chromium only; not a real device).
        const throttled = testInfo.project.name === 'pdf-pixel7-emulated' && browserName === 'chromium';
        if (throttled) {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        }

        await openLab(page, lang, template);
        const name = sampleBiodata(lang).personal.name;
        const { buf, suggested, ms } = await downloadPdf(page, testInfo, `${lang}-${template}`);

        // Exact filename (D20) — also for the Devanagari name.
        expect(suggested).toBe(pdfFileName(name));
        expect(suggested).toBe(lang === 'hi' ? 'अदिति_क्षत्रिय_BIO-DATA_ARIL-Labs.pdf' : 'Aditi_Kshatriya_BIO-DATA_ARIL-Labs.pdf');

        const info = inspectPdf(buf);
        expect(info.pages).toHaveLength(1);
        expect(info.pages[0]!.widthPt).toBeCloseTo(A4.w, 2);
        expect(info.pages[0]!.heightPt).toBeCloseTo(A4.h, 2);
        expect(info.images).toHaveLength(1);
        expect(info.images[0]).toMatchObject({ width: 2480, height: 3508, filter: 'DCTDecode' });
        expect(info.fonts).toHaveLength(0);
        expect(info.title).toBe(pdfBaseName(name));
        expect(buf.length).toBeLessThanOrEqual(MAX_BYTES);
        // The ≤ 3 s budget is measured serially for the report (scripts in docs/phase-2-pdf-report.md);
        // here, under full parallel test load, only a hang/regression ceiling is enforced.
        expect(ms).toBeLessThanOrEqual(5000);

        // Pixel comparison against this browser's own on-screen rendering of the page.
        const preview = await previewShot(page, testInfo.outputPath('preview.png'));
        const diff = await imageDiff(pageJpeg(info), preview);
        expect(diff.mean, 'PDF image differs from the on-screen preview').toBeLessThan(MAX_MEAN_DIFF);
        expect(diff.strongPct, 'text or images missing/misplaced vs. the preview').toBeLessThan(MAX_STRONG_PCT);

        expect(external, 'requests to other origins').toEqual([]);
        expect(cspViolations, 'CSP violations').toEqual([]);
        record(testInfo, { method: 'I', renderer: 'canvas2d', lang, template, ms, bytes: buf.length, diffMean: +diff.mean.toFixed(2), diffStrongPct: +diff.strongPct.toFixed(2), throttled });
      });
    }
  }

  test('filename rule: "Test User" and unsafe characters', async ({ page }, testInfo) => {
    await openLab(page, 'en', 'template-1');
    for (const [name, expected] of [
      ['Test User', 'Test_User_BIO-DATA_ARIL-Labs.pdf'],
      ['  राम / "श्याम" : 2? ', 'राम_श्याम_2_BIO-DATA_ARIL-Labs.pdf'],
      ['', 'Biodata_BIO-DATA_ARIL-Labs.pdf'],
    ] as const) {
      await page.getByTestId('lab-name').fill(name);
      const { suggested } = await downloadPdf(page, testInfo, `name-${expected}`);
      expect(suggested).toBe(expected);
      expect(pdfFileName(name)).toBe(expected);
    }
  });

  test('same PDF whatever the viewport (320 px vs 1920 px)', async ({ page, isMobile }, testInfo) => {
    test.skip(isMobile, 'viewport is fixed by the device profile');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openLab(page, 'hi', 'template-3');
    const wide = inspectPdf((await downloadPdf(page, testInfo, 'wide')).buf);
    await page.setViewportSize({ width: 320, height: 640 });
    await openLab(page, 'hi', 'template-3');
    const narrow = inspectPdf((await downloadPdf(page, testInfo, 'narrow')).buf);
    const identical = pageJpeg(wide).equals(pageJpeg(narrow));
    const diff = await imageDiff(pageJpeg(wide), pageJpeg(narrow), 800);
    record(testInfo, { check: 'viewport-independence', byteIdentical: identical, diffMean: diff.mean, diffStrongPct: diff.strongPct });
    expect(diff.mean).toBeLessThan(0.5);
    expect(diff.strongPct).toBe(0);
  });

  test('200 DPI fallback for memory-constrained phones', async ({ page }, testInfo) => {
    await openLab(page, 'hi', 'template-1');
    await page.getByTestId('dpi-200').click();
    const { buf, ms } = await downloadPdf(page, testInfo, 'dpi200');
    const info = inspectPdf(buf);
    expect(info.images[0]).toMatchObject({ width: 1654, height: 2339 });
    record(testInfo, { method: 'I', renderer: 'canvas2d', dpi: 200, ms, bytes: buf.length });
  });
});

test.describe('method P — native "Print / Save as PDF" (secondary)', () => {
  test.beforeEach(({ browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'Playwright can only print to PDF with desktop Chromium engines');
  });

  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      test(`${lang} · ${template}: one A4 page, embedded fonts, extractable text`, async ({ page }, testInfo) => {
        await openLab(page, lang, template);
        const name = sampleBiodata(lang).personal.name;
        const before = await page.title();

        // What printBiodata() does before window.print(): clone into the print host, set title.
        // It also swaps the artwork and photo to their JPEG print copies and waits for them.
        const suggestedTitle = await page.evaluate(async () => {
          (window as unknown as { __cleanup: () => void }).__cleanup = await window.__pdfLab!.preparePrint();
          return document.title;
        });
        expect(suggestedTitle).toBe(pdfBaseName(name));

        await page.emulateMedia({ media: 'print' });
        const t0 = Date.now();
        // A user's defaults in Chrome's dialog: "Background graphics" OFF.
        const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
        const ms = Date.now() - t0;
        await page.emulateMedia({ media: 'screen' });
        await page.evaluate(() => (window as unknown as { __cleanup: () => void }).__cleanup());
        expect(await page.title()).toBe(before);
        await expect(page.locator('#print-host')).toHaveCount(0);

        const file = testInfo.outputPath(`print-${lang}-${template}.pdf`);
        (await import('node:fs')).writeFileSync(file, buf);
        const info = inspectPdf(buf);

        // Exactly one A4 page (Chromium rounds A4 to whole CSS pixels: ≤ 0.4 pt off).
        expect(info.pages).toHaveLength(1);
        expect(Math.abs(info.pages[0]!.widthPt - A4.w)).toBeLessThan(0.5);
        expect(Math.abs(info.pages[0]!.heightPt - A4.h)).toBeLessThan(0.5);

        // Fonts: all embedded, all ours — no system fallback font.
        expect(info.fonts.length).toBeGreaterThan(0);
        for (const f of info.fonts) {
          expect(f.embedded, `${f.baseFont} embedded`).toBe(true);
          expect(f.baseFont).toMatch(/\+(NotoSansDevanagari|Poppins|PlayfairDisplay)-/);
        }
        // Template artwork prints even with background graphics off (it is an <img>), and the
        // JPEG print copies are embedded unchanged (DCTDecode) — no lossless re-encoding.
        expect(info.images.some((i) => i.width === 2480 && i.height === 3508)).toBe(true);
        for (const img of info.images) expect(img.filter, `${img.width}×${img.height} image`).toBe('DCTDecode');
        expect(buf.length).toBeLessThanOrEqual(1024 * 1024);

        // Text extraction: with ActualText (Acrobat / PDFium / poppler) every string must match.
        const wanted = expectedStrings(lang);
        const missingActual = wanted.filter((s) => !containsLoosely(info.text.actualText, s));
        expect(missingActual).toEqual([]);
        // Glyph-only extraction (pdf.js / Firefox viewer): recorded, asserted for English only.
        const missingGlyphs = wanted.filter((s) => !containsLoosely(info.text.glyphs, s));
        if (lang === 'en') expect(missingGlyphs).toEqual([]);

        record(testInfo, {
          method: 'P', lang, template, ms, bytes: buf.length,
          actualTextSpans: info.actualTextSpans,
          extractActualText: `${wanted.length - missingActual.length}/${wanted.length}`,
          extractGlyphsOnly: `${wanted.length - missingGlyphs.length}/${wanted.length}`,
          fonts: info.fonts.map((f) => f.baseFont.replace(/^[A-Z]{6}\+/, '')),
        });
      });
    }
  }
});

test.describe('export controls', () => {
  for (const lang of LANGS) {
    test(`${lang} UI: labels; print never promises a file name`, async ({ page }) => {
      await page.goto('/');
      await page.evaluate((l) => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l })), lang);
      await openLab(page, 'hi', 'template-1');
      const t = (lang === 'hi' ? hi : en).export;
      await expect(page.getByTestId('download-pdf')).toHaveText(t.download);
      await expect(page.getByTestId('print-pdf')).toHaveText(t.print);
      await expect(page.getByText(t.printHint)).toBeVisible();
      await expect(page.getByText(t.printHint)).not.toContainText('BIO-DATA');
      if (lang === 'en') {
        expect(t.printHint).toBe('Best for selectable English text. Hindi text selection and copying may vary depending on your PDF viewer.');
      }
    });
  }
});
