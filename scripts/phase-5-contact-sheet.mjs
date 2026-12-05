/**
 * Composes the Phase 5 page baselines into contact sheets for the owner's visual review:
 * rows = templates 1–4, columns = EN minimal · EN maximal · HI minimal · HI maximal.
 * Output goes to phase-5-evidence/ (git-ignored). Run: node scripts/phase-5-contact-sheet.mjs
 */
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'tests/e2e/preview-visual.spec.ts-snapshots';
const OUT = 'phase-5-evidence';
const W = 480;
const H = 679;
const GAP = 24;
const LABEL = 34;

const files = await readdir(SRC);
const find = (set, t, lang, data, photo) => {
  const prefix = `${set}-template-${t}-${lang}-${data}-${photo}-`;
  const f = files.find((n) => n.startsWith(prefix));
  if (!f) throw new Error(`missing baseline ${prefix}*`);
  return path.join(SRC, f);
};

const SHEETS = {
  'approval-16': { set: 'approval', columns: [['en', 'minimal', 'nophoto'], ['en', 'maximal', 'photo'], ['hi', 'minimal', 'nophoto'], ['hi', 'maximal', 'photo']] },
  'extra-16': { set: 'extra', columns: [['en', 'minimal', 'photo'], ['en', 'maximal', 'nophoto'], ['hi', 'minimal', 'photo'], ['hi', 'maximal', 'nophoto']] },
};

await mkdir(OUT, { recursive: true });
for (const [name, sheet] of Object.entries(SHEETS)) {
  const width = GAP + sheet.columns.length * (W + GAP);
  const height = GAP + 4 * (H + LABEL + GAP);
  const layers = [];
  for (let t = 1; t <= 4; t++) {
    for (let c = 0; c < sheet.columns.length; c++) {
      const [lang, data, photo] = sheet.columns[c];
      const left = GAP + c * (W + GAP);
      const top = GAP + (t - 1) * (H + LABEL + GAP);
      const caption = `template-${t} · ${lang.toUpperCase()} · ${data} · ${photo === 'photo' ? 'with photo' : 'no photo'}`;
      layers.push({ input: Buffer.from(`<svg width="${W}" height="${LABEL}"><text x="0" y="22" font-family="Arial" font-size="18" fill="#2a1410">${caption}</text></svg>`), left, top });
      layers.push({ input: await sharp(find(sheet.set, t, lang, data, photo)).resize(W, H, { fit: 'contain', background: '#9a8f88' }).png().toBuffer(), left, top: top + LABEL });
    }
  }
  await sharp({ create: { width, height, channels: 3, background: '#cfc4bd' } }).composite(layers).png().toFile(path.join(OUT, `${name}.png`));
  console.log(`${OUT}/${name}.png`);
}
