# Phase 2 — PDF technical validation report (final)

_2026-11-30 · owner review decisions D22–D26 applied · status: **awaiting owner approval** · nothing committed_

## 1. Final architecture decision

| | **Primary — "Download PDF"** | **Secondary — "Print / Save as PDF"** |
|---|---|---|
| How | Off-screen A4 page → **Canvas 2D renderer** → JPEG (q 0.92) → in-house PDF writer → Blob download | Clone of the page in `#print-host` → A4 print CSS → `window.print()` |
| Filename | Exactly `<username>_BIO-DATA_ARIL-Labs.pdf` | Suggested only (page title); chosen in the browser's dialog |
| Text | Image only (no text) | Vector text; English selectable/searchable |
| UI wording (D22) | "Download PDF" | "Print / Save as PDF" — *"Best for selectable English text. Hindi text selection and copying may vary depending on your PDF viewer."* |
| Images | — | JPEG print copies of artwork/photo (D25), embedded unchanged |

- The SVG `foreignObject` renderer was removed (D23).
- No dependency was added; HarfBuzz is not used.
- **Phase 8 (approved, D24):** prototype an invisible, selectable Hindi + English text layer on
  the image PDF; not promised until it passes coordinates, reading-order, conjunct, matra, reph
  and nukta tests.
- **Phase 8 release validation (D26):** real Android, real iPhone, real Safari, physical A4 prints.

## 2. What was built (uncommitted)

| File | Purpose |
|---|---|
| `src/features/pdf/pdfWriter.ts` | One A4 page + one JPEG (`DCTDecode`, bytes unchanged), UTF-16 `/Title`, `/Lang`. |
| `src/features/pdf/rasterize.ts` | Canvas 2D renderer (boxes, borders, radii, `<img>` with `object-fit`, text via `fillText`). |
| `src/features/pdf/imagePdf.ts` | Download pipeline with stage timings. |
| `src/features/pdf/stage.ts` | Off-screen natural-size page, so output never depends on the viewport. |
| `src/features/pdf/download.ts` | Blob + `<a download>` with the exact filename. |
| `src/features/pdf/print.ts`, `print.css` | Print host, `data-print-src` → JPEG swap (awaited), title suggestion, cleanup on `afterprint`. |
| `scripts/optimize-assets.mjs` | Now also writes `*-print.jpg` copies (q90, 4:4:4) — originals and existing WebP unchanged. |
| `public/images/templates/template-{1..4}-print.jpg`, `public/images/home/hero-couple-print.jpg` | Generated print copies (2272 KB total, own 3 MB budget; loaded only when printing). |
| `src/features/dev/pdf-lab/*` | Lab `#/dev/pdf-lab` (dev server and `npm run build:lab` only; absent from the production build). |
| `src/i18n/locales/{en,hi}.ts` | Export strings incl. the approved print description. |
| `tests/unit/pdfWriter.test.ts` | Writer structure, xref offsets, exact A4, JPEG passthrough, Devanagari title. |
| `tests/e2e/pdf.spec.ts`, `tests/e2e/helpers/pdf.ts` | PDF matrix + in-house PDF inspector. |
| `scripts/pdf-evidence.mjs` | Samples, screenshots, extracted text, timings, artwork comparison → `phase-2-evidence/`. |

Config: `vite.config.ts` (`__PDF_LAB__`, `dist-lab/`, production CSP on `vite preview`),
`playwright.config.ts`, `package.json` (scripts only), `.gitignore`, `responsive.spec.ts`.

## 3. Test environments — what was really tested

| Environment | Kind | Download PDF | Print / Save as PDF |
|---|---|---|---|
| Chrome 158 (Windows 11) | **Real browser**, isolated Playwright profile | ✅ | ✅ (Chromium print-to-PDF engine) |
| Edge 158 (Windows 11) | **Real browser**, isolated Playwright profile | ✅ | ✅ |
| Chromium 159 | Playwright build | ✅ | ✅ |
| Firefox 159 | Playwright build | ✅ | ⚠️ not tested (Playwright cannot print in Firefox) |
| WebKit 27.2 on Windows | Playwright build — same engine as Safari, **not** Apple's text stack | ✅ | ❌ not tested |
| Android Chrome | **Emulation** (Pixel 7 profile, 4× CPU slowdown) | ✅ | ❌ |
| iOS Safari | **Emulation** (iPhone 15 profile on WebKit) | ✅ | ❌ |
| Real Safari, real phones, paper | **Not available** → Phase 8 (D26) | ❌ | ❌ |

All automation ran in Playwright-launched browsers with throwaway profiles; PDFs were checked
programmatically (in-house inspector) and in Firefox's pdf.js. No personal browser session or
global keyboard input is used (D26 safety requirement).

## 4. Test results

| Suite | Result |
|---|---|
| Unit (Vitest) | **125 passed** (10 new: PDF writer) |
| E2E full run (`PDF_CHANNELS=1 npx playwright test`) | **113 passed, 36 skipped** — skips by design: 18 Phase 1 (responsive runs once), 16 print tests on non-Chromium/mobile projects, 2 viewport tests on fixed device profiles |
| PDF matrix | Download PDF: EN + HI × templates 1, 3 in 7 projects — exact filename, 1 A4 page, 2480 × 3508 JPEG, ≤ 3 MB, pixel match with the browser's own preview, no other-origin requests, no CSP violations · 200 DPI fallback · filename rules · byte-identical at 320 px and 1920 px (5 engines) |
| | Print: 1 A4 page, all fonts embedded (ours only), artwork printed with background graphics off, all images `DCTDecode`, ≤ 1 MB, Hindi + English text matches input via `/ActualText`, English via glyph-only extraction, title suggestion set and restored |
| Responsive (D21) | Lab + export controls pass 8 viewports × EN/HI |
| `typecheck`, `build`, `build:lab` | clean; production JS 17.09 KB gz (lab code absent) |

## 5. File sizes and timings (serial runs, `phase-2-evidence/timings.json`)

**Download PDF (300 DPI)**

| Environment | Size HI / EN | First export | Next exports |
|---|---|---|---|
| Chromium 159 | 748–787 / 839–870 KB | 0.22–0.34 s | 0.14–0.16 s |
| Chrome 158 | 744–771 / 835–854 KB | 0.34–0.46 s; 2.5 s on the very first export after browser start (GPU warm-up) | 0.15–0.22 s |
| Edge 158 | 744–771 / 835–854 KB | 0.27–0.77 s | 0.17–0.32 s |
| Firefox 159 | 1144–1151 / 1281–1284 KB | 0.30–0.38 s | 0.14–0.15 s |
| WebKit 27.2 | 738–756 / 825–836 KB | 0.45–0.55 s | 0.41–0.50 s |
| Pixel 7 emulation, 4× CPU | as Chromium | **0.93–1.21 s** (target ≤ 3 s) | 0.60–0.77 s; 200 DPI 0.38–0.50 s |

**Print / Save as PDF (time to PDF, excluding the user's dialog)**

| | Before (WebP artwork) | **Now (JPEG print copies)** |
|---|---|---|
| Size HI | 2538–2785 KB | **661–746 KB** |
| Size EN | 2526–2772 KB | **649–734 KB** |
| Time | 0.46–0.64 s | **0.08–0.27 s** |

**Artwork quality (D25)** — PSNR against the lossless 2480 × 3508 master:

| Template | WebP (screen) | JPEG print copy (q90, 4:4:4) |
|---|---|---|
| 1 Shubh Aarambh | 184 KB · 45.55 dB | 623 KB · 49.68 dB |
| 2 Royal Maroon | 96 KB · 48.22 dB | 450 KB · 51.40 dB |
| 3 Royal Dark Plain | 149 KB · 44.51 dB | 538 KB · 49.77 dB |
| 4 Royal Dark Traditional | 155 KB · 45.12 dB | 569 KB · 49.13 dB |

The JPEG copies are measurably closer to the master than the screen WebP; side-by-side 100 % crops
(master | WebP | JPEG) are in `screenshots/artwork-template-N-master-webp-jpeg.png` and show no
visible difference. Photo copy: 91 KB.

## 6. Copy / paste and search

| Extractor / viewer | Hindi (print) | English (print) | Verified by |
|---|---|---|---|
| `/ActualText`-aware (how Acrobat and poppler extract) | ✅ 22/22 | ✅ 22/22 | in-house inspector, every run |
| Glyph-only (ToUnicode) | ❌ 5/22 | ✅ 22/22 | in-house inspector |
| pdf.js — Firefox 159's viewer | ❌ `नाम : अ⍰द⍰त क्ष ⍰त्र य` (ि matra and reph lost) | ✅ | real viewer, `getTextContent()` |
| Chrome / Edge viewer (PDFium) | renders correctly; copy not verified | renders correctly | copy cannot be verified programmatically → Phase 8 |
| Download PDF | no text (image) | no text | by design; Phase 8 text-layer prototype (D24) |

## 7. Samples and screenshots

`phase-2-evidence/` (git-ignored, regenerate with `node scripts/pdf-evidence.mjs`):
- `samples/method-I/` — Download PDFs: chromium, chrome, msedge, firefox, webkit × hi/en × template-1/3 (20 files)
- `samples/method-P/` — Print PDFs: chromium, chrome, msedge × hi/en × template-1/3 (12 files)
- `screenshots/` — `preview-*` (on-screen page), `pdf-I-<engine>-*` (download PDF pages),
  `pdf-P-*.pdfjs.png` (print PDFs rendered in pdf.js), `artwork-template-*` (quality crops)
- `text/` — print-PDF text per extractor (`actualText`, `glyphs`, `pdfjs`)
- `timings.json` — all figures in §5

## 8. Outstanding manual / release-validation requirements (Phase 8, D26)

1. Real Android (Chrome): Download PDF lands in Downloads with the exact name; time on a
   mid-range phone ≤ 3 s; memory with a 2480 × 3508 canvas; print sheet "Save as PDF".
2. Real iPhone (Safari): download to Files with the exact name; print sheet flow; Hindi rendering.
3. Real Safari (macOS): Hindi rendering (CoreText) in both methods; print dialog name suggestion.
4. Firefox native printing (manual): one page, Hindi rendering, fonts.
5. Chrome/Edge PDF viewer copy-paste of a Hindi line (manual, in a test profile).
6. Physical A4 prints of EN + HI from both methods (colours, margins, dark template).
7. Phase 8 text-layer prototype tests (D24) before any searchable claim.

## 9. How to reproduce

```bash
npm test
PDF_CHANNELS=1 npx playwright test           # everything incl. installed Chrome/Edge
npm run build:lab && npm run preview:lab -- --port 5299
node scripts/pdf-evidence.mjs                 # → phase-2-evidence/
```
