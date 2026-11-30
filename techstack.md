# Shaadi Mitra — Tech Stack

Guiding rule: **every dependency must earn its place.** If a feature can be written in a small,
testable in-house module, it is, instead of pulling in a library.

## Runtime (shipped to users)

| Choice | Version | Why | Alternatives considered |
|---|---|---|---|
| **TypeScript** | 7.0.2 | Required; strict mode catches data-model mistakes early. | — |
| **Preact** | 11.2.0 | ~4 KB gz. The app has many linked inputs and a live, inline-editable preview; declarative rendering avoids hand-synced DOM bugs. JSX via `jsxImportSource: "preact"`, no Babel plugin needed. | Vanilla TS (lighter but error-prone for two-way live preview); React (~45 KB, unnecessary); Svelte/Solid (fine, but Preact is smaller ecosystem risk). |
| **@preact/signals** | 2.11.4 | ~2 KB. Fine-grained updates: typing in one field re-renders only that field in the preview. Also a clean hook for debounced autosave. | Context + useState (more re-renders); Zustand (extra dep). |

Total runtime JS budget: **≤ 60 KB gz** for the app (scaffold is 5 KB gz today).

## In-house modules (instead of libraries)

| Need | Approach | Library avoided |
|---|---|---|
| Primary "Download PDF" (exact filename) | Minimal PDF writer: A4 page + embedded JPEG (`DCTDecode`), saved as `<username>_BIO-DATA_ARIL-Labs.pdf` via Blob download. | jsPDF (~300 KB), pdf-lib (~200 KB) — neither shapes Devanagari text. |
| Secondary "Print / Save as PDF" | Browser-native printing with an A4 print stylesheet — vector output, selectable/searchable text where Hindi rendering is verified reliable (Phase 2). Filename only suggested via the page title, never promised. Zero code dependencies. | Same as above. |
| Rasterize page (image path) | **Canvas 2D renderer** (chosen in Phase 2): draws the live layout's boxes, images and text with `fillText`, so the browser's own shaper handles Devanagari. The SVG `foreignObject` snapshot was measured and removed (D23: web-font text missing in Chromium, wrong scale in WebKit). | html2canvas (large, weak Indic support); `html-to-image` (a `foreignObject` approach — same failures). |
| Hindi text shaping for a vector PDF | **Not recommended** after Phase 2: a HarfBuzz-shaped vector PDF (~0.5 MB WebAssembly) would need `/ActualText` for Hindi just like Chrome's print output, which pdf.js ignores. Instead, Phase 8 prototypes an in-house invisible text layer on the image PDF (D24, approved for prototyping only). | HarfBuzz (WASM) |
| PDF checks in tests | In-house inspector `tests/e2e/helpers/pdf.ts` (pages, fonts, embedding, images, text with and without `/ActualText`) + Firefox's built-in pdf.js as an independent viewer. | pdf.js / pdf-lib as dev dependencies |
| Photo crop/zoom/pan | Pointer Events + Canvas 2D. | cropperjs (~40 KB). |
| IndexedDB | ~40-line promise wrapper. | idb / idb-keyval. |
| i18n | Typed key → string dictionaries (`en.ts`, `hi.ts`); missing keys fail typecheck. | i18next (~40 KB). |
| Routing | Hash-based screen switch; homepage sections (`#/templates`, `#/features`, `#/help`) are routes that scroll to the section, so refresh and back/forward work. | preact-router / wouter. |
| Icons | ~20 inline SVG line icons in `src/app/Icon.tsx` (no network, no font icons). | lucide / icon fonts. |

## Fonts (self-hosted WOFF2, SIL Open Font License)

| Use | Font | Notes |
|---|---|---|
| UI text and Hindi headings | **Poppins** (400/500/600/700, Latin + Devanagari) | Matches the clean sans of the mockups in both scripts. Its Devanagari digits (U+0966–096F) are excluded because Poppins draws them like Latin digits. |
| Biodata text, Hindi fallback | **Noto Sans Devanagari** (400/500/600/700) | Complete conjunct coverage; renders Devanagari digits. |
| English headings | **Playfair Display** (600/700, italic 400) | Matches the serif headings in the homepage mockups. |

Fonts come from the `@fontsource/*` dev packages (5.3.0). `npm run assets` copies the needed
WOFF2 subsets to `public/fonts/` and generates `src/styles/fonts.css` from Fontsource's own
`@font-face` rules (exact unicode-ranges, so a page only downloads the scripts it uses). No
runtime CDN calls (privacy + CSP). They must be loaded before PDF rendering
(`document.fonts.load`) so Hindi glyphs never fall back to a system font.

## Build and tooling (dev only, never shipped)

| Tool | Version | Purpose |
|---|---|---|
| Vite | 8.4.0 | Dev server, production bundling, hashed asset names. |
| Vitest | 5.1.2 | Unit tests (schema, migrations, filename, age/height utils, PDF writer bytes, i18n completeness). |
| Playwright | 1.65.1 | E2E on Chromium, WebKit, Firefox + mobile emulation (and installed Chrome/Edge with `PDF_CHANNELS=1`); PDF download and print-to-PDF checks against the production-minified lab build; visual regression of the A4 page. No dependency was added in Phase 2. |
| Wrangler | 4.169.1 | Local preview of the Cloudflare build and deployment. |
| Node.js | ≥ 22 (dev machine: 24.14.0) | Build tooling only. |

Dev-only additions in Phase 1: **sharp** 0.35.6 (image derivation in
`scripts/optimize-assets.mjs`; writes to `public/images/`, never touches `assets/`; since Phase 2 it
also writes JPEG print copies `*-print.jpg`, D25),
**fake-indexeddb** 6.2.8 (IndexedDB in unit tests), **@fontsource/noto-sans-devanagari**,
**@fontsource/poppins**, **@fontsource/playfair-display** 5.3.0 (font source files).

## Hosting

**Cloudflare Workers Static Assets** (Free plan), configured in `wrangler.jsonc` with only an
`assets` block — no Worker script, KV, D1, R2 or secrets. Cloudflare Pages works identically
with the same `dist/` output if preferred. `public/_headers` provides CSP, security and cache
headers.

## Browser support

Latest 2 versions of Chrome, Edge, Firefox, Safari; Chrome Android; Safari iOS 16+.
Required platform features: ES2022, CSS custom properties, Pointer Events, IndexedDB,
`createImageBitmap`, `document.fonts`, `Blob` downloads.

## Explicitly not used

No backend, database, auth provider, analytics, ads, tracking pixels, external font/CDN calls,
paid APIs, CSS framework (plain CSS with design tokens is enough), or state-management library
beyond signals.
