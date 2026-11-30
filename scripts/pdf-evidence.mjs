/**
 * Phase 2 evidence generator (dev tool, never shipped).
 *
 * Produces, in ./phase-2-evidence/ (git-ignored):
 *   samples/method-I/<browser>-<lang>-<template>.pdf    image "Download PDF" from each engine
 *   samples/method-P/<browser>-<lang>-<template>.pdf    native print (Chromium print engine)
 *   screenshots/preview-…png, pdf-I-…png, pdf-P-…png     on-screen page vs PDF renders (pdf.js)
 *   text/P-…{actualText,glyphs,pdfjs}.txt                extracted text per extractor
 *   timings.json                                         serial timings (cold + warm runs)
 *
 * Usage:  npm run build:lab && npm run preview:lab -- --port 5299   (in another terminal)
 *         node scripts/pdf-evidence.mjs [http://localhost:5299]
 * Optional: Chrome / Edge are used when installed (Playwright channels).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, createReadStream } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, firefox, webkit, devices } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.argv[2] ?? 'http://localhost:5299';
const OUT = path.resolve('phase-2-evidence');
const LANGS = ['hi', 'en'];
const TEMPLATES = ['template-1', 'template-3'];
const { inspectPdf } = await import(pathToFileURL(path.resolve('tests/e2e/helpers/pdf.ts')).href).catch(() => {
  throw new Error('Run with Node ≥ 22.6 (TypeScript type stripping) from the repo root.');
});

rmSync(OUT, { recursive: true, force: true });
for (const d of ['samples/method-I', 'samples/method-P', 'screenshots', 'text']) mkdirSync(path.join(OUT, d), { recursive: true });

const ENGINES = [
  { id: 'chromium', type: chromium, opts: {} },
  { id: 'chrome', type: chromium, opts: { channel: 'chrome' } },
  { id: 'msedge', type: chromium, opts: { channel: 'msedge' } },
  { id: 'firefox', type: firefox, opts: {} },
  { id: 'webkit', type: webkit, opts: {} },
];

async function launch(engine) {
  try {
    return await engine.type.launch(engine.opts);
  } catch {
    console.log(`  (skipped ${engine.id}: not installed)`);
    return null;
  }
}

async function openLab(page, lang, template, extra = '') {
  await page.goto(`${BASE}/?lang=${lang}&template=${template}${extra}#/dev/pdf-lab`);
  await page.waitForSelector('[data-biodata-page]');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
  });
}

async function download(page) {
  const before = await page.getByTestId('lab-result').count();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-pdf').click()]);
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="lab-result"]').length > n, before);
  const li = page.getByTestId('lab-result').first();
  return { dl, ms: Number(await li.getAttribute('data-ms')), text: await li.textContent() };
}

const timings = [];

// ---- Method I: samples + serial timings (cold first export, then 2 warm) ----------------------
for (const engine of ENGINES) {
  const browser = await launch(engine);
  if (!browser) continue;
  console.log(`method I · ${engine.id} ${browser.version()}`);
  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1920, height: 1080 } });
      await openLab(page, lang, template);
      const runs = [];
      for (let i = 0; i < 3; i++) {
        const r = await download(page);
        runs.push(r.ms);
        if (i === 0) {
          const file = path.join(OUT, 'samples/method-I', `${engine.id}-${lang}-${template}.pdf`);
          await r.dl.saveAs(file);
          if (engine.id === 'chromium' || engine.id === 'firefox' || engine.id === 'webkit') {
            const jpeg = inspectPdf(readFileSync(file)).images[0].data;
            await sharp(jpeg).resize(1240).png().toFile(path.join(OUT, 'screenshots', `pdf-I-${engine.id}-${lang}-${template}.png`));
          }
          timings.push({ method: 'I', browser: `${engine.id} ${browser.version()}`, lang, template, suggestedFilename: r.dl.suggestedFilename(), bytes: readFileSync(file).length });
        }
      }
      Object.assign(timings[timings.length - 1], { coldMs: runs[0], warmMs: runs.slice(1) });
      if (engine.id === 'chromium') {
        await page.locator('.pdf-lab__scaler').screenshot({ path: path.join(OUT, 'screenshots', `preview-${lang}-${template}.png`), style: '.app-header,.bottom-nav{visibility:hidden!important}' });
      }
      await page.close();
    }
  }
  await browser.close();
}

// ---- Method I on an emulated mid-range phone: Pixel 7 profile + 4× CPU throttling ----------
{
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true });
  console.log('method I · Pixel 7 emulation, 4× CPU throttling');
  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await openLab(page, lang, template);
      const runs = [];
      for (let i = 0; i < 3; i++) runs.push((await download(page)).ms);
      const r200 = await (async () => { await page.getByTestId('dpi-200').click(); return (await download(page)).ms; })();
      timings.push({ method: 'I', browser: 'Pixel 7 emulation (Chromium, 4× CPU slowdown)', lang, template, coldMs: runs[0], warmMs: runs.slice(1), dpi200Ms: r200 });
      await page.close();
    }
  }
  await browser.close();
}

// ---- Method P: native print through the Chromium print engine -------------------------------
for (const engine of ENGINES.filter((e) => e.type === chromium)) {
  const browser = await launch(engine);
  if (!browser) continue;
  console.log(`method P · ${engine.id} ${browser.version()}`);
  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      await openLab(page, lang, template);
      const title = await page.evaluate(async () => { window.__cleanup = await window.__pdfLab.preparePrint(); return document.title; });
      await page.emulateMedia({ media: 'print' });
      const t0 = Date.now();
      const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
      const ms = Date.now() - t0;
      await page.evaluate(() => window.__cleanup());
      const file = path.join(OUT, 'samples/method-P', `${engine.id}-${lang}-${template}.pdf`);
      writeFileSync(file, buf);
      const info = inspectPdf(buf);
      writeFileSync(path.join(OUT, 'text', `P-${engine.id}-${lang}-${template}.actualText.txt`), info.text.actualText);
      writeFileSync(path.join(OUT, 'text', `P-${engine.id}-${lang}-${template}.glyphs.txt`), info.text.glyphs);
      timings.push({ method: 'P', browser: `${engine.id} ${browser.version()}`, lang, template, ms, bytes: buf.length, suggestedTitle: title, fonts: info.fonts.map((f) => `${f.baseFont}${f.embedded ? '' : ' (not embedded)'}`) });
      await page.close();
    }
  }
  await browser.close();
}

// ---- Render method-P PDFs in Firefox's pdf.js: screenshot + what pdf.js extracts -------------
{
  const dir = path.join(OUT, 'samples/method-P');
  const server = http.createServer((req, res) => {
    const f = path.join(dir, decodeURIComponent(req.url.slice(1)));
    if (!existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'application/pdf' });
    createReadStream(f).pipe(res);
  }).listen(0);
  const port = server.address().port;
  const browser = await firefox.launch({ firefoxUserPrefs: { 'pdfjs.disabled': false } });
  console.log(`pdf.js · Firefox ${browser.version()}`);
  const page = await browser.newPage({ viewport: { width: 1000, height: 1300 } });
  for (const lang of LANGS) {
    for (const template of TEMPLATES) {
      const name = `chromium-${lang}-${template}`;
      await page.goto(`http://localhost:${port}/${name}.pdf`);
      await page.waitForSelector('.textLayer span', { timeout: 20000 });
      await page.waitForTimeout(800);
      const text = await page.evaluate(async () => {
        const app = window.wrappedJSObject?.PDFViewerApplication ?? window.PDFViewerApplication;
        const pg = await app.pdfDocument.getPage(1);
        const tc = await pg.getTextContent();
        return tc.items.map((i) => i.str + (i.hasEOL ? '\n' : '')).join('');
      });
      writeFileSync(path.join(OUT, 'text', `P-${name}.pdfjs.txt`), text);
      await page.locator('#viewer .page').first().screenshot({ path: path.join(OUT, 'screenshots', `pdf-P-${name}.pdfjs.png`) });
    }
  }
  await browser.close();
  server.close();
}

// ---- Artwork: WebP (screen) vs JPEG print copy, against the lossless A4 master -------------
// Same master as scripts/optimize-assets.mjs; crops of the top-left ornament at 100 %.
const artwork = [];
for (const n of [1, 2, 3, 4]) {
  const scaled = await sharp(path.resolve('assets', `template ${n}.png`)).resize({ height: 3508, kernel: 'lanczos3' }).toBuffer({ resolveWithObject: true });
  const left = Math.floor((scaled.info.width - 2480) / 2);
  const master = await sharp(scaled.data).extract({ left, top: 0, width: 2480, height: 3508 }).sharpen({ sigma: 0.8, m1: 0.5, m2: 1.5 }).removeAlpha().raw().toBuffer();
  const row = { template: `template-${n}` };
  const crops = [];
  for (const [kind, file] of [['webp', `template-${n}.webp`], ['jpeg', `template-${n}-print.jpg`]]) {
    const p = path.resolve('public/images/templates', file);
    const px = await sharp(p).removeAlpha().raw().toBuffer();
    let se = 0;
    for (let i = 0; i < master.length; i++) se += (master[i] - px[i]) ** 2;
    row[kind] = { file, kb: Math.round(readFileSync(p).length / 1024), psnrDb: +(10 * Math.log10((255 * 255) / (se / master.length))).toFixed(2) };
    crops.push(await sharp(p).extract({ left: 0, top: 0, width: 600, height: 600 }).png().toBuffer());
  }
  crops.unshift(await sharp(master, { raw: { width: 2480, height: 3508, channels: 3 } }).extract({ left: 0, top: 0, width: 600, height: 600 }).png().toBuffer());
  await sharp({ create: { width: 1816, height: 600, channels: 3, background: '#888' } })
    .composite(crops.map((c, i) => ({ input: c, left: i * 608, top: 0 })))
    .png()
    .toFile(path.join(OUT, 'screenshots', `artwork-template-${n}-master-webp-jpeg.png`));
  artwork.push(row);
}
timings.push({ artwork });

writeFileSync(path.join(OUT, 'timings.json'), JSON.stringify(timings, null, 2));
console.log(`\nWrote ${OUT}`);
