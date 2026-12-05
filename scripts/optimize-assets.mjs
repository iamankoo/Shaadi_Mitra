// Derives web/print-ready images and self-hosted fonts from source material.
//
//   npm run assets
//
// - Reads the ORIGINAL design files in assets/ (read-only; never modified, renamed or deleted).
// - Writes derived files to public/images/ and public/fonts/ (safe to regenerate at any time).
// - Prints a size report and fails if the image budget is exceeded.

import { mkdir, readFile, writeFile, copyFile, stat, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets');
const OUT_IMG = path.join(ROOT, 'public', 'images');
const OUT_FONTS = path.join(ROOT, 'public', 'fonts');
const IMAGE_BUDGET_BYTES = 3 * 1024 * 1024;
/** JPEG print copies (`*-print.jpg`) load only when printing; budgeted separately. */
const PRINT_BUDGET_BYTES = 3 * 1024 * 1024;
const PRINT_JPEG = { quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' };

// A4 at 300 DPI.
const A4_PX = { width: 2480, height: 3508 };

const src = (name) => path.join(SRC, name);

/** Hash of every original, so a run can prove the originals were not touched. */
async function hashOriginals() {
  const files = (await readdir(SRC)).filter((f) => f.toLowerCase().endsWith('.png')).sort();
  const out = {};
  for (const f of files) out[f] = createHash('sha256').update(await readFile(src(f))).digest('hex');
  return out;
}

// ---------------------------------------------------------------------------------------------
// Templates: scale to A4 height at 300 DPI, crop the ~1.2% extra width evenly from both sides
// (the sources are 0.7155 wide-to-tall vs A4's 0.7071), light sharpening after upscaling.
// ---------------------------------------------------------------------------------------------
const TEMPLATES = [
  { id: 'template-1', file: 'template 1.png' },
  { id: 'template-2', file: 'template 2.png' },
  { id: 'template-3', file: 'template 3.png' },
  { id: 'template-4', file: 'template 4.png' },
];

async function buildTemplates() {
  const dir = path.join(OUT_IMG, 'templates');
  await mkdir(dir, { recursive: true });
  for (const t of TEMPLATES) {
    const scaled = await sharp(src(t.file))
      .resize({ height: A4_PX.height, kernel: 'lanczos3' })
      .toBuffer({ resolveWithObject: true });
    const left = Math.floor((scaled.info.width - A4_PX.width) / 2);
    const print = sharp(scaled.data)
      .extract({ left, top: 0, width: A4_PX.width, height: A4_PX.height })
      .sharpen({ sigma: 0.8, m1: 0.5, m2: 1.5 });
    await print.clone().webp({ quality: 86, effort: 6 }).toFile(path.join(dir, `${t.id}.webp`));
    // Print copy (Phase 2): browsers embed JPEG in "Save as PDF" output unchanged but re-encode
    // WebP losslessly (2.3 MB per page). q90 without chroma subsampling keeps the thin gold and
    // maroon lines crisp: 49–51 dB PSNR vs the lossless master (WebP q86: 44.5–48 dB).
    await print.clone().jpeg(PRINT_JPEG).toFile(path.join(dir, `${t.id}-print.jpg`));
    await sharp(src(t.file))
      .resize({ width: 480, kernel: 'lanczos3' })
      .webp({ quality: 82, effort: 6 })
      .toFile(path.join(dir, `${t.id}-thumb.webp`));
  }
}

// ---------------------------------------------------------------------------------------------
// Ornaments keyed out of the maroon splash background into transparent images, so they can be
// reused on maroon headers and cream sections alike.
//
// Keying: alpha = how far a pixel is from the background colour, scaled so the reference ink
// colour is fully opaque. Colour is then un-mixed from the background.
// ---------------------------------------------------------------------------------------------
const MAROON_BG = [79, 2, 18];

/** True if original-image point (x, y) lies above the polyline `erase` (used to drop overlaps). */
function aboveLine(erase, x, y) {
  for (let i = 1; i < erase.length; i++) {
    const [x0, y0] = erase[i - 1];
    const [x1, y1] = erase[i];
    if (x >= x0 && x <= x1) return y < y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return false;
}

async function keyed(file, box, { bg = MAROON_BG, ink, lo = 0.12, hi = 0.75, width, erase }) {
  const { data, info } = await sharp(src(file))
    .extract(box)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  const inkDist = Math.hypot(ink[0] - bg[0], ink[1] - bg[1], ink[2] - bg[2]);
  for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
    if (erase) {
      const px = i / 3;
      if (aboveLine(erase, box.left + (px % info.width), box.top + Math.floor(px / info.width))) continue;
    }
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const d = Math.hypot(r - bg[0], g - bg[1], b - bg[2]) / inkDist;
    const a = Math.min(1, Math.max(0, (d - lo) / (hi - lo)));
    if (a <= 0) continue;
    // Un-mix from the background: p = a*c + (1-a)*bg  =>  c = (p - (1-a)*bg) / a
    const un = (p, k) => Math.min(255, Math.max(0, Math.round((p - (1 - a) * bg[k]) / a)));
    out[o] = un(r, 0);
    out[o + 1] = un(g, 1);
    out[o + 2] = un(b, 2);
    out[o + 3] = Math.round(a * 255);
  }
  let img = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 });
  if (width) img = img.resize({ width, withoutEnlargement: true });
  return img;
}

const GOLD = [243, 212, 168];
const COPPER = [176, 64, 40];

const ORNAMENTS = [
  // Brand mark (couple line-art with heart) and wordmarks, from the desktop splash screens.
  { out: 'brand/logo-mark.webp', file: 'splash pc.png', box: { left: 688, top: 66, width: 300, height: 250 }, ink: GOLD, width: 400 },
  { out: 'brand/wordmark-en.webp', file: 'splash pc.png', box: { left: 470, top: 322, width: 730, height: 155 }, ink: GOLD, width: 900 },
  { out: 'brand/wordmark-hi.webp', file: 'splash hindi pc.png', box: { left: 530, top: 307, width: 610, height: 166 }, ink: GOLD, width: 800 },
  // Gold leaf sprig (mirror it in CSS for the other side). The gold swoosh that overlaps the
  // crop's top-left corner is erased above the given polyline.
  {
    out: 'ornaments/leaf-sprig.webp', file: 'splash pc.png', box: { left: 0, top: 150, width: 262, height: 232 }, ink: GOLD, width: 360,
    erase: [[0, 246], [60, 176], [120, 128], [262, 40]],
  },
  // Copper mandala corners (used on maroon only).
  { out: 'ornaments/mandala-top-right.webp', file: 'splash pc.png', box: { left: 1300, top: 0, width: 372, height: 315 }, ink: COPPER, lo: 0.35, hi: 1, width: 480, small: 240 },
  { out: 'ornaments/mandala-bottom-left.webp', file: 'splash pc.png', box: { left: 0, top: 570, width: 335, height: 371 }, ink: COPPER, lo: 0.35, hi: 1, width: 440, small: 240 },
];

async function buildOrnaments() {
  for (const o of ORNAMENTS) {
    const target = path.join(OUT_IMG, o.out);
    await mkdir(path.dirname(target), { recursive: true });
    const img = await keyed(o.file, o.box, o);
    await img.webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(target);
    // A narrower copy for small screens, where the ornament is drawn about 112 px wide.
    if (o.small) {
      const narrow = await keyed(o.file, o.box, { ...o, width: o.small });
      await narrow.webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(target.replace(/\.webp$/, `-${o.small}.webp`));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Site icons (Phase 3): the brand mark (already derived above) on a maroon rounded tile.
// favicon-48.png for browser tabs, apple-touch-icon.png (180 px) for home-screen shortcuts.
// ---------------------------------------------------------------------------------------------
async function buildIcons() {
  const dir = path.join(OUT_IMG, 'icons');
  await mkdir(dir, { recursive: true });
  const mark = path.join(OUT_IMG, 'brand', 'logo-mark.webp');
  for (const [file, size, radius] of [['favicon-48.png', 48, 10], ['apple-touch-icon.png', 180, 0]]) {
    const inner = Math.round(size * 0.82);
    const tile = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#4f0212"/></svg>`,
    );
    const logo = await sharp(mark).resize({ width: inner, height: inner, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    await sharp(tile).composite([{ input: logo, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile(path.join(dir, file));
  }
}

// ---------------------------------------------------------------------------------------------
// Falling flowers & leaves (Phase 3 addition). Source: the owner's `live-effect/` folder
// (git-ignored, read-only, verified unchanged by SHA-256). Transparent margins are trimmed and
// each sprite is reduced to 128 px on its longest side (shown at ≤ 44 CSS px, so sharp up to
// ~3× density). When the folder is absent (fresh clone), the committed copies are kept.
// Not used: drop 3 (blue anemone — off-palette), drop 6 (large monstera leaf — heavy/tropical).
// drop 10 (long-stemmed red rose) is included at the owner's request; being tall, it is shown
// less often and sized by height in the engine so it never dominates.
// ---------------------------------------------------------------------------------------------
const PETAL_SRC = path.join(ROOT, 'live-effect');
const PETALS = [
  { out: 'rose-red', file: 'drop 9.png' },
  { out: 'rose-pink', file: 'drop 8.png' },
  { out: 'cosmos-pink', file: 'drop 1.png' },
  { out: 'daisy-pink', file: 'drop 2.png' },
  { out: 'lily-red', file: 'drop 4.png' },
  { out: 'rose-stem-red', file: 'drop 10.png' },
  { out: 'leaf-green', file: 'drop 5.png' },
  { out: 'sprig-green', file: 'drop 7.png' },
];

async function hashPetalSources() {
  const out = {};
  for (const p of PETALS) out[p.file] = createHash('sha256').update(await readFile(path.join(PETAL_SRC, p.file))).digest('hex');
  return out;
}

async function buildPetals() {
  try {
    await stat(PETAL_SRC);
  } catch {
    console.log('live-effect/ not found — keeping the committed public/images/petals/ copies.');
    return;
  }
  const before = await hashPetalSources();
  const dir = path.join(OUT_IMG, 'petals');
  await mkdir(dir, { recursive: true });
  const sizes = [];
  for (const p of PETALS) {
    const trimmed = await sharp(path.join(PETAL_SRC, p.file)).trim({ threshold: 1 }).toBuffer();
    const info = await sharp(trimmed)
      .resize({ width: 128, height: 128, fit: 'inside', kernel: 'lanczos3' })
      .webp({ quality: 82, alphaQuality: 90, effort: 6 })
      .toFile(path.join(dir, `${p.out}.webp`));
    sizes.push(`${p.out} ${info.width}x${info.height}`);
  }
  const after = await hashPetalSources();
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('live-effect source images changed!');
  console.log(`Petal sprites: ${sizes.join(', ')} (live-effect sources verified unchanged).`);
}

// ---------------------------------------------------------------------------------------------
// Hero couple photo, cropped from inside the arched frame of the mobile homepage (the version
// with the most visible photo). Phase 3 applies the arch shape in CSS.
// ---------------------------------------------------------------------------------------------
async function buildHero() {
  const dir = path.join(OUT_IMG, 'home');
  await mkdir(dir, { recursive: true });
  const crop = sharp(src('main page mobile.png')).extract({ left: 470, top: 160, width: 427, height: 420 });
  await crop.clone().webp({ quality: 84, effort: 6 }).toFile(path.join(dir, 'hero-couple.webp'));
  // Print copy, used by the Phase 2 PDF lab as its sample photo.
  await crop.clone().jpeg(PRINT_JPEG).toFile(path.join(dir, 'hero-couple-print.jpg'));
}

// ---------------------------------------------------------------------------------------------
// Fonts: copy the needed WOFF2 subsets out of the @fontsource dev packages and generate
// src/styles/fonts.css from their own @font-face rules (exact unicode-ranges), pointing at the
// self-hosted copies in /fonts/.
// ---------------------------------------------------------------------------------------------
const FONT_SOURCES = [
  { pkg: 'poppins', css: ['400.css', '500.css', '600.css', '700.css'], subsets: ['latin', 'latin-ext', 'devanagari'] },
  { pkg: 'noto-sans-devanagari', css: ['400.css', '500.css', '600.css', '700.css'], subsets: ['latin', 'devanagari'] },
  { pkg: 'playfair-display', css: ['600.css', '700.css', '400-italic.css'], subsets: ['latin', 'latin-ext'] },
];

async function buildFonts() {
  await mkdir(OUT_FONTS, { recursive: true });
  const rules = [];
  for (const { pkg, css, subsets } of FONT_SOURCES) {
    const pkgDir = path.join(ROOT, 'node_modules', '@fontsource', pkg);
    for (const cssFile of css) {
      const text = await readFile(path.join(pkgDir, cssFile), 'utf8');
      for (const block of text.match(/@font-face\s*{[^}]*}/g) ?? []) {
        const file = block.match(/files\/([^)]+?\.woff2)/)?.[1];
        if (!file) continue;
        const subset = file.slice(pkg.length + 1).replace(/-\d+-(normal|italic)\.woff2$/, '');
        if (!subsets.includes(subset)) continue;
        await copyFile(path.join(pkgDir, 'files', file), path.join(OUT_FONTS, file));
        let rule = block.replace(/src:[^;]+;/, `src: url(/fonts/${file}) format('woff2');`);
        // Poppins draws Devanagari digits (U+0966–096F) with Latin-looking shapes, which would
        // misrepresent user-typed Hindi numerals (D4). Leave them to Noto Sans Devanagari.
        if (pkg === 'poppins' && subset === 'devanagari') {
          if (!rule.includes('U+0900-097F')) throw new Error('Unexpected Poppins Devanagari unicode-range');
          rule = rule.replace('U+0900-097F', 'U+0900-0965,U+0970-097F');
        }
        rules.push(rule);
      }
    }
  }
  const header = [
    '/* GENERATED by scripts/optimize-assets.mjs from @fontsource packages (SIL OFL 1.1). Do not edit. */',
    '/* Fonts are self-hosted from /fonts/; no third-party font requests are made. */',
    '',
    '',
  ].join('\n');
  await writeFile(path.join(ROOT, 'src', 'styles', 'fonts.css'), header + rules.join('\n\n') + '\n');
  // The SIL Open Font License requires the licence to travel with redistributed font files.
  for (const { pkg } of FONT_SOURCES) {
    await copyFile(path.join(ROOT, 'node_modules', '@fontsource', pkg, 'LICENSE'), path.join(OUT_FONTS, `${pkg}-OFL.txt`));
  }
}

// ---------------------------------------------------------------------------------------------

async function dirSize(dir, pattern = /\.(webp|woff2|png)$/) {
  let total = 0;
  const rows = [];
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !pattern.test(entry.name)) continue;
    const p = path.join(entry.parentPath, entry.name);
    const { size } = await stat(p);
    total += size;
    rows.push([path.relative(ROOT, p).replaceAll('\\', '/'), size]);
  }
  return { total, rows };
}

const before = await hashOriginals();
await Promise.all([buildTemplates(), buildOrnaments(), buildHero(), buildFonts()]);
await buildIcons(); // needs the logo mark from buildOrnaments()
await buildPetals();
const after = await hashOriginals();
if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Original assets changed!');

const kb = (n) => `${(n / 1024).toFixed(0).padStart(6)} KB`;
const images = await dirSize(OUT_IMG);
const fonts = await dirSize(OUT_FONTS);
const printCopies = await dirSize(OUT_IMG, /-print\.jpg$/);
for (const [p, s] of [...images.rows, ...printCopies.rows, ...fonts.rows]) console.log(`${kb(s)}  ${p}`);
console.log(`${kb(images.total)}  images total (budget ${kb(IMAGE_BUDGET_BYTES).trim()})`);
console.log(`${kb(printCopies.total)}  print JPEG copies, loaded only when printing (budget ${kb(PRINT_BUDGET_BYTES).trim()})`);
console.log(`${kb(fonts.total)}  fonts total`);
console.log(`Originals unchanged: ${Object.keys(after).length} files verified by SHA-256.`);
if (images.total > IMAGE_BUDGET_BYTES || printCopies.total > PRINT_BUDGET_BYTES) {
  console.error('Image budget exceeded.');
  process.exit(1);
}
