# Shaadi Mitra — Implementation & Testing Roadmap

**Rules for every phase**
- A phase is complete only when **every** exit criterion is met and verified — no partial exits.
- Each phase ends with: `npm run typecheck`, `npm test`, `npm run build` green, relevant
  Playwright specs green, a manual check on desktop + a real mobile device, and owner approval.
- Commits use only the owner's own Git identity, with no co-author trailers.
  Nothing is committed or pushed without the owner's explicit go-ahead for that specific action.
- Original files in `assets/` are never modified, renamed or deleted.
- **Responsive (D21), every phase:** everything the phase builds is checked mobile-first at
  320, 375, 412 (phones), 768, 1024 (tablets), 1366 (laptop), 1440 and 1920 px (desktops), in
  **both Hindi and English**, by `tests/e2e/responsive.spec.ts` (no horizontal scroll, nothing
  outside the viewport, 44 px touch targets, undistorted images, no overlapping parts) plus
  screenshots reviewed at 320 px and 1920 px. Each phase adds its screens to that suite. A phase
  is not complete until its responsive checks pass.

Phase 2 (PDF + Hindi rendering) is deliberately early: it is the highest technical risk, and
its outcome shapes how templates and the preview are built.

---

## Phase 0 — Repository audit & setup ✅ (this phase)
- Audit the 12 design assets (dimensions, palette, layout, conflicts).
- Choose architecture and stack; scaffold Vite + TypeScript + Preact; Cloudflare config;
  `.gitignore`, security headers; docs (`README.md`, `architecture.md`, `techstack.md`, this file).
- **Verified:** dependencies install, `npm run build` (5 KB gz bundle) and `npm test` pass.
- **Exit:** ✅ approved 2026-11-30. Owner decisions D1–D8, D19, D20 recorded in
  `docs/open-questions.md`; all Phase 0 questions resolved.

## Phase 1 — Foundation (design system, assets, i18n, storage core) ✅ approved 2026-11-30
**Build**
- `scripts/optimize-assets.mjs`: derive WebP images into `public/images/` (templates at A4
  300 DPI + thumbnails, brand mark/wordmarks and ornaments keyed to transparency, hero photo),
  never touching `assets/` (verified by SHA-256 before/after every run).
- Design tokens from the mockups: maroon `#4f0212` / deep `#37010a`, gold `#d6933c`,
  champagne `#f3d4a8`, cream `#fdf4f0`, navy `#000616`; radii, shadows, spacing, type scale.
- Self-hosted subsetted fonts (Noto Sans Devanagari, Poppins incl. its Devanagari, Playfair
  Display), with `@font-face` rules generated from the Fontsource packages.
- i18n module with typed `en`/`hi` dictionaries (UI strings, all biodata labels, D19 template
  names).
- `BiodataDocument` schema, signal store, `localStorage` + IndexedDB adapters, migrations.
- App shell + hash router (splash, home, editor screens as empty placeholders).
- Utilities: age from DOB, height formatting, filename sanitizer, debounce.

**Test**
- Unit: i18n completeness (every `en` key exists in `hi` and vice-versa), schema validation,
  migration pipeline, storage round-trip (fake IndexedDB), filename sanitizer table
  (English, Hindi, empty, emoji, illegal chars, very long names), age edge cases (leap-day DOB).
- Check: optimized images visually match originals; total `public/images` size budget ≤ 3 MB.

**Exit:** tokens/fonts render Hindi conjuncts correctly in a test page (क्ष, त्र, ज्ञ, श्र, द्ध,
र्‍, nukta forms); storage survives reload; all unit tests green.

**Results (2026-11-30)**
- Unit: 115 tests, all passing (`npm test`). E2E (Chromium desktop + Pixel 7 emulation):
  40 passing, 18 intentionally skipped (the responsive matrix sets its own viewports so runs
  once; the specimen screenshot is taken on desktop only).
- Responsive (D21): shell and placeholder screens pass the 8-viewport × 2-language matrix,
  plus a 320 px long-unbroken-text check. Mobile-first CSS; the header language switch uses
  short labels ("EN" / "हिं", full accessible names) below 400 px so brand and switch fit at
  320 px. The checker was confirmed to fail on a deliberately broken header.
- `npm run typecheck` and `npm run build` clean; production JS 16.7 KB gz, CSS 2.1 KB gz;
  dev-only specimen excluded from the production bundle.
- Images 915 KB total (budget 3 MB); fonts 559 KB across 26 subset files (each page loads only
  the subsets it uses).
- Hindi rendering verified visually in the dev specimen (`#/dev/specimen`) and by an automated
  conjunct-shaping check for Poppins and Noto Sans Devanagari at 400–700.
- Finding fixed: Poppins draws Devanagari digits (०–९) with Latin-looking shapes. The generated
  `@font-face` excludes U+0966–096F from Poppins so they render in Noto Sans Devanagari;
  guarded by an e2e test that was confirmed to fail without the fix.
- Deviations from the original plan: WebP only (no AVIF/PNG fallbacks — every target browser
  supports WebP); one leaf ornament (mirrored in CSS) instead of two, because the right-hand
  crop overlapped the gold swoosh; the migration pipeline is tested with a synthetic v1→v3
  chain because no pre-v1 data exists; Phase 1 e2e runs against the dev server (the
  production build is covered from Phase 2).

## Phase 2 — PDF methods: image download (primary) + native print (secondary), risk-first
Owner decisions D7 + D20: both export options ship.
- **Primary "Download PDF"** = image-based PDF, exact filename `<username>_BIO-DATA_ARIL-Labs.pdf`.
- **Secondary "Print / Save as PDF"** = browser-native printing, prioritizing selectable and
  searchable text where Hindi rendering is reliable. Its filename is only *suggested* to the
  browser; no exact filename is promised.

This phase builds both and measures where native printing gives reliable searchable Hindi text.

**Build (one hard-coded biodata, EN + HI, templates 1 and 3 — one light, one dark)**
- **Method I — Image-based "Download PDF" (primary):** rasterize the same A4 page to a canvas
  (DOM → SVG `foreignObject` → canvas; Canvas 2D renderer as its fallback), minimal in-house
  PDF writer (A4 + JPEG), Blob download with the exact filename.
- **Method P — Native "Print / Save as PDF" (secondary, vector, selectable text):** A4 print
  stylesheet (`@page { size: A4; margin: 0 }`, `print-color-adjust: exact` so dark template
  backgrounds print), print-only render of the page, `document.title` temporarily set to
  `<username>_BIO-DATA_ARIL-Labs` as a best-effort filename *suggestion* (not guaranteed),
  `window.print()`.
- Shared filename module.

**Measure for each method × browser** (Chrome + Edge + Firefox on Windows, Safari macOS,
Chrome Android, Safari iOS)
1. **Visual fidelity:** Devanagari conjuncts/matras (क्ष त्र ज्ञ श्र द्ध, ि-matra, nukta forms) and
   layout match the on-screen preview; fonts embedded, no fallback font; photo present;
   template background and colours printed; exactly one A4 page, no clipping or blank 2nd page.
2. **Text quality (P only):** text selectable; copy-paste of a known Hindi and English
   paragraph extracts the same characters in the same order; Ctrl+F finds a Hindi word.
3. **Flow:** steps from button to saved file; I must always produce the exact filename; for P,
   record what each browser suggests (informational only); whether a mobile user can actually
   obtain a PDF file.
4. **Cost:** time to PDF on a mid-range Android phone (≤ 3 s target), file size (≤ 3 MB), crashes.

**Decision rule**
- I is the primary "Download PDF" on every browser; it must pass criteria 1, 3 and 4 everywhere.
- P is offered as "Print / Save as PDF" on browsers where it passes criterion 1. Where it also
  passes criterion 2, the UI describes it as giving selectable/searchable text; where Hindi text
  extraction is unreliable, it is still offered for printing but without that claim (or hidden
  if criterion 1 fails). Per-browser results are documented.
- The UI never promises an exact filename for P.
- If P cannot give reliable searchable Hindi text anywhere, report it: a third option (shaping
  Hindi text in the browser with a HarfBuzz WebAssembly build and writing a vector PDF) could add
  searchable text to the primary download, but adds a ~0.5 MB dependency and needs owner
  approval first.

**Test**
- Unit: PDF writer structure (header, xref offsets, trailer), page size exactly
  595.28 × 841.89 pt; filename sanitizer.
- E2E (Chromium): method I download name equals `Test_User_BIO-DATA_ARIL-Labs.pdf`, parses as one
  A4 page; method P checked via `page.pdf()` with print media — one A4 page, text extractable,
  extracted Hindi text matches the input string.
- Manual: real-device runs for every cell of the matrix; paper print of EN + HI from each method.

- Responsive (D21): export controls usable at every viewport in both languages; generated
  PDFs are byte-identical in layout whether produced on a 320 px phone or a 1920 px desktop.

**Exit:** comparison table (screenshots, extracted-text results, timings, sizes) and the
per-browser availability/labelling of the Print option recorded in `architecture.md`; owner
approves.

## Phase 3 — Splash, language selection & homepage
**Build**
- Splash (desktop + mobile, EN + HI) faithful to the mockups; language choice persisted.
- Homepage: header/nav, hero with arched photo frame, 4-feature strip, template gallery,
  "Create Your Biodata Now" CTA, mobile bottom nav — in both languages.
- Hindi / English language switch in the header on every screen, in the slot the mockups use
  for "Login / Sign Up" (D2).
- **Not built (D1):** Login / Sign Up button, account icon, light/dark theme toggle.
- Template gallery shows the four real template artworks with their D19 names — Shubh Aarambh,
  Royal Maroon, Royal Dark Plain, Royal Dark Traditional (Hindi names in the Hindi UI) — not the
  mockup's maroon "Classic" card (D6).
- Resume prompt when a saved draft exists.

**Test**
- Playwright visual comparisons at 1672 × 941 and ~412 × 915 (EN + HI) against approved
  baselines; keyboard navigation; Lighthouse ≥ 95 performance/accessibility on mobile.
- No horizontal scroll from 320 px to 1920 px; Hindi text never clipped in buttons.

- Responsive (D21): splash and homepage at all 8 viewports × EN/HI; mobile bottom nav below
  1024 px, top nav above; hero image keeps its aspect; template cards keep A4 proportions.

**Exit:** owner sign-off on side-by-side screenshots vs. mockups.

## Phase 4 — Details form & autosave
**Build**
- Step 1 Personal Details: name, gender, DOB (shows derived age), religion, height (ft/in),
  complexion, education, occupation, contact number, optional photo slot (picker only).
- Step 2 Family Details: father name + occupation, mother name + occupation, sisters,
  brothers, family contact number, address.
- Sensible pickers with free-text "Other" (religion, complexion), Indian phone validation
  (10 digits, optional +91), inline bilingual error messages, progress indicator.
- Debounced autosave, `pagehide` flush, restore on reload, "Start over" with confirmation,
  storage-unavailable warning.

**Test**
- Unit: validators (phone formats, DOB in future/too young), autosave debounce timing.
- E2E: fill form → reload → all values restored (both languages); kill tab mid-typing (close
  context) → restored; private-mode simulation (storage throws) → app still usable.
- Accessibility: every input labelled, errors announced (`aria-live`), works with keyboard only.

- Responsive (D21): form steps at all 8 viewports × EN/HI; inputs ≥ 44 px tall, mobile
  keyboard types (`tel`, `date`), labels never truncated in Hindi, error text wraps.

**Exit:** data entered on mobile survives app switch / reload on a real Android and iPhone.

## Phase 5 — Templates & live preview
**Build**
- Template registry for the 4 original templates, one entry per file — `template 1.png` to
  `template 4.png` — each a separate design (D6): background, palette, safe area, header area,
  photo slot, and the D19 names (Shubh Aarambh / शुभ आरंभ, Royal Maroon / रॉयल मरून,
  Royal Dark Plain / रॉयल डार्क सादा, Royal Dark Traditional / रॉयल डार्क पारंपरिक).
  No additional or invented templates.
- A4 page component (210 × 297 mm), CSS-scaled to the viewport; EN and HI label sets.
- Desktop split view (form | preview); mobile Form/Preview tabs.
- Template switcher keeps all data; empty fields hidden automatically.
- Overflow handling: auto font-size step-down, then a clear "content too long" warning.

**Test**
- Visual regression: each template × {EN, HI} × {minimal data, maximal data, with/without photo}.
- E2E: typing in the form updates the preview within one frame; template switch preserves data.

- Responsive (D21): A4 preview keeps exact 210:297 proportions at every viewport (scaled, never
  reflowed); preview fully visible and scrollable on 320 px phones; split view only ≥ 1024 px.

**Exit:** all 16 visual baselines approved by owner.

## Phase 6 — Photo upload & editor
**Build**
- Upload (JPEG/PNG/WebP/HEIC where supported), EXIF orientation, downscale large images.
- Editor: drag to reposition, wheel/pinch/slider zoom, resize photo frame in the template,
  reset, remove. Blob stored in IndexedDB; crop rect in the document.

**Test**
- Unit: crop math (clamping, zoom around pointer, aspect preservation).
- E2E: upload fixture → crop → reload → same crop restored; 20 MB photo doesn't crash mobile
  emulation; touch gestures via Playwright touch emulation.

- Responsive (D21): photo editor usable at 320 px with touch (drag, pinch, slider fallback),
  controls ≥ 44 px, crop frame never larger than the viewport; mouse + wheel on desktop.

**Exit:** photo edits look identical in preview and (spike) PDF output.

## Phase 7 — Inline editing & customization
**Build**
Scope is exactly owner decision D5:
- **Inline text editing:** click-to-edit values, labels and headings in the preview
  (plain text, two-way synced with the form).
- **Font size** (global scale + per-section), **font style** (font family, bold, italic),
  **text colour** (headings, labels, values), **spacing** (line and section spacing),
  **alignment** (left / centre / right per section, label–value column alignment).
- **Field visibility:** show/hide any field or section (empty fields hidden automatically).
- **Section ordering where practical:** reorder Personal / Family / Contact blocks; the photo
  slot and template header stay fixed where the artwork requires it.
- **Photo positioning and resizing** on the page (move and resize the photo frame within the
  template's safe area; crop/zoom from Phase 6).
- **Template switching** that keeps all data and compatible customizations.
- **Restore original design:** one action resets all customization for the current template
  (data is kept); per-group resets for text styles, layout and photo.
- **Not in scope (D3):** user-added custom fields or any extra predefined fields.

**Test**
- E2E: inline edit ↔ form two-way sync; rich-HTML paste stripped to text; each customization
  applied, survives reload, and is cleared by "Restore original design"; template switch keeps
  data; reordered sections and moved photo never leave the A4 safe area.
- Security: XSS payloads in every field render as literal text.

- Responsive (D21): customization panel as a bottom sheet on phones and a side panel on
  desktop; inline editing works with touch and on-screen keyboards without hiding the field.

**Exit:** every customization appears identically in preview and PDF.

## Phase 8 — Production PDF export (Hindi & English)
**Build**
Both options from D20, for all 4 templates and both languages:
- **Primary "Download PDF"** (image-based): one tap, saves
  `<username>_BIO-DATA_ARIL-Labs.pdf` exactly. Buttons "Download English PDF" and
  "हिंदी PDF डाउनलोड करें".
- **Secondary "Print / Save as PDF"** (browser-native, vector): offered and labelled per the
  Phase 2 per-browser results; described as selectable/searchable only where Hindi extraction was
  verified reliable. The UI says the file name is chosen in the browser's dialog — no exact
  filename is promised.
- The Hindi PDF translates labels/headings only; user-entered values are reproduced exactly as
  typed (D4) on both options.
- Progress state, failure message with retry; low-memory DPI fallback for the download path.

**Test**
- E2E matrix (Download PDF): 4 templates × 2 languages → valid PDF, one A4 page, filename exactly
  `<username>_BIO-DATA_ARIL-Labs.pdf`, ≤ 3 MB.
- E2E (Print / Save as PDF, via print-media `page.pdf()`): 4 templates × 2 languages → one A4
  page; Hindi and English text extraction matches the input where the option is labelled
  searchable. Filename is not asserted.
- Values check: for each language, every user-entered value appears unchanged (text extraction
  on the print path; visual check on the download path).
- Pixel comparison of PDF page render vs. preview screenshot (tolerance threshold).
- Real devices: Chrome Android, Safari iOS (download lands in Files/Downloads), desktop
  Chrome/Edge/Firefox/Safari. Physical print test of all 8 combinations.

- Responsive (D21): both PDF buttons reachable and ≥ 44 px at every viewport; the PDF output
  is identical whichever device/viewport generated it.

**Exit:** owner approves printed samples.

## Phase 9 — Hardening
- Accessibility audit (WCAG 2.2 AA: contrast, focus order, screen-reader labels in both languages).
- Performance: JS ≤ 60 KB gz, LCP ≤ 2.5 s on 4G mobile, fonts preloaded.
- Privacy audit (D8): zero outbound requests after load (verified via Playwright network log);
  CSP violations = 0; personal data exists only in the page, `localStorage`, IndexedDB and the
  generated file.
- Error boundaries, storage corruption recovery, very old browser message.
- Content: Help/FAQ and Features sections, privacy note, ARIL Labs footer.

- Responsive (D21): full matrix re-run on Chromium, Firefox and WebKit, plus real Android and
  iPhone; landscape phones; 200% browser zoom and large system font sizes.

**Exit:** full regression suite green on all target browsers.

## Phase 10 — Cloudflare deployment & release
- Deploy `dist/` via Wrangler (Workers Static Assets) or Git-connected builds; custom domain
  if available; verify `_headers` applied in production.
- Smoke test production on desktop + mobile; Lighthouse on production URL.
- Tag `v1.0.0`; update README with the live URL.

**Exit:** production smoke test passes; owner announces release.
