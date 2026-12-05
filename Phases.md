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

## Phase 2 — PDF methods: image download (primary) + native print (secondary), risk-first ✅ approved 2026-11-30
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

**Results (2026-11-30; owner review decisions D22–D26 applied; approved and committed as
`41ba496`).** Full report: [docs/phase-2-pdf-report.md](docs/phase-2-pdf-report.md); summary in
`architecture.md` §5.5.
- **Decision:** primary "Download PDF" = Canvas 2D renderer → JPEG → in-house writer, exact
  filename; secondary "Print / Save as PDF" with the D22 description (selectable English; Hindi
  may vary by viewer). `foreignObject` renderer removed (D23). No dependency added.
- **Download PDF:** exact filename, one A4 page, 2480 × 3508 JPEG, 0.74–1.28 MB, pixel-matching the
  preview in Chromium, real Chrome 158, real Edge 158, Firefox 159 and WebKit, plus Pixel 7 and
  iPhone 15 *emulation*; byte-identical at 320 px and 1920 px. Serial: 0.14–0.55 s desktop
  (very first export after Chrome start 2.5 s); 0.93–1.21 s on an emulated mid-range phone.
- **Print / Save as PDF** (Chromium, Chrome, Edge): one A4 page, all fonts embedded, artwork
  printed with background graphics off, JPEG print copies embedded unchanged (D25) →
  **649–746 KB** (was 2.5–2.8 MB), 0.08–0.27 s. English extracts everywhere; Hindi only in
  viewers reading `/ActualText` (broken in pdf.js / Firefox's viewer).
- **JPEG print copies (D25):** q90 4:4:4, 450–623 KB per template, 49.1–51.4 dB PSNR vs the
  lossless master (screen WebP 44.5–48.2 dB); originals and WebP unchanged.
- Tests: 125 unit; full e2e 113 passed / 36 skipped by design (PDF matrix on the production lab
  build with production CSP; responsive matrix includes the export controls).

**Exit criteria status**
| Criterion | Status |
|---|---|
| Build both methods on one hard-coded biodata, EN + HI, templates 1 and 3 | ✅ |
| Shared filename module; exact download filename | ✅ (`utils/filename.ts`; verified in 7 environments) |
| Unit: PDF writer structure, exact A4 size, filename | ✅ |
| E2E: download filename + one A4 page; print one A4 page + Hindi text matches input | ✅ (Hindi via `/ActualText`; glyph-only extraction fails — documented, D22 wording) |
| Measure fidelity / text / flow / cost per browser | ✅ for all available environments (report §3) |
| Real-device runs; Safari; paper prints | ➡️ **deferred to Phase 8 by owner decision D26** (release-validation requirements) |
| Responsive (D21): export controls at every viewport, viewport-independent PDFs | ✅ |
| Comparison table + Print labelling in `architecture.md` | ✅ |
| `typecheck`, `test`, `build` green; originals unchanged; no new dependencies | ✅ |
| Owner approval | ✅ approved 2026-11-30 |

## Phase 3 — Splash, language selection & homepage ✅ COMPLETE (2026-12-05)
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

**Closed 2026-12-05.** The owner approved all eight corrected comparisons and accepted the final passing
Lighthouse set as the closure criterion, with the reproducibility caveat below on record.

**Visual sign-off and Lighthouse (2026-12-05)** — the owner approved the eight corrected comparisons.
On the final build every page met performance median ≥ 95, accessibility 100, LCP median ≤ 2.5 s and
CLS median 0.000, after loading-priority and small-screen image changes; an earlier set on the same build
scored performance 74–78 on this laptop (docs/phase-3-lighthouse-report.md).

**Visual corrections (2026-12-05, before the sign-off)** — after the owner's review the splash and homepage were brought closer
to the mockups (report §7): designs and main button on the first screen at 1672 × 941 and 412 × 915, no
split words, new comparisons in `phase-3-evidence/side-by-side/closure-2/`, 8 baselines regenerated.
Browser and responsive suites pass. At that time sign-off was pending and Lighthouse performance ≥ 95 was not confirmed
for that build (loaded machine; report §7.6). The notes below are earlier history.

**Closure update (2026-12-04)** — full report: [docs/phase-3-report.md](docs/phase-3-report.md). Lighthouse
mobile medians 97–99 performance, 100 accessibility; splash and homepage validated on Chromium, Firefox,
WebKit and phone emulations (current code, not retroactive to the original commit); eight mockup-vs-baseline
comparisons in `phase-3-evidence/side-by-side/closure/`. At that time visual sign-off was pending; one
mid-word break found at 412 px (English) awaits a decision. The 2026-11-30 results below are historical.

**Results (2026-11-30, awaiting owner review — not committed).**
- **Splash:** rebuilt from the mockups (logo, wordmark, tagline, ring divider, mandalas, leaves,
  gold swooshes — no screenshot backgrounds). The language buttons are the "Get Started"
  action; pre-choice text follows the browser language; choice saved; later visits skip it;
  deep links continue after the choice; `#/welcome` reopens it.
- **Homepage (EN + HI):** hero with arched (clip-path) photo frame and gold ring divider,
  4-feature strip, gallery of the four real templates with D19 names and selection (saved in
  the document), short Help/FAQ section, "Create Your Biodata Now", privacy footer, resume
  prompt with confirmed "Start a new biodata".
- **Navigation:** Home · Create Biodata · Templates · Features · Help — top bar ≥ 1024 px,
  bottom tabs below; hash routes for sections, refresh/back/forward safe; language switch on
  every screen; no login/account/theme (D1).
- **Create Biodata entry** (`#/create`): shows the chosen design and biodata language (changeable)
  from the single `BiodataDocument`; states that the details form is not available yet (Phase 4).
- **Tests:** 131 unit; full e2e 207 passed / 54 skipped by design (new `site.spec.ts` on
  desktop + mobile Chromium, Firefox, WebKit and iPhone 15 emulation; responsive matrix 12
  viewports × EN/HI incl. clipping/overlap/A4-card/nav-mode checks; 8 visual baselines at
  1672 × 941 and 412 × 915; Phase 1 + Phase 2 suites unchanged in coverage).
- **Performance (not Lighthouse):** production build, Pixel 7 emulation, slow 4G, 4× CPU:
  LCP 1.43–1.49 s splash, 2.00–2.08 s home; CLS ≤ 0.036; JS 23.4 KB gz.

**Exit criteria status**
| Criterion | Status |
|---|---|
| Splash desktop + mobile, EN + HI; choice persisted | ✅ |
| Homepage: header/nav, arched hero, feature strip, gallery, CTA, mobile bottom nav — EN + HI | ✅ |
| Language switch on every screen in the Login/Sign Up slot; no login/theme (D1, D2) | ✅ |
| Four real templates with D19 names, no "Classic" card (D6) | ✅ |
| Resume prompt when a draft exists | ✅ |
| Visual baselines at 1672 × 941 and 412 × 915 (EN + HI) | ✅ regenerated after the visual corrections; approved with the comparisons (2026-12-05); all 8 pass |
| Keyboard navigation | ✅ (gallery by Tab + Enter/Space; focus moves to new screens) |
| Lighthouse ≥ 95 performance/accessibility (mobile) | ✅ accepted by the owner: final set 97–99 median, accessibility 100 (2026-12-05). Caveat: earlier sets on the same build scored lower (docs/phase-3-lighthouse-report.md §D) |
| No horizontal scroll 320–1920 px; Hindi never clipped in buttons | ✅ (24 viewport × language runs) |
| Responsive (D21): bottom nav < 1024, top nav ≥ 1024, hero aspect, A4 cards | ✅ |
| Owner sign-off on side-by-side screenshots vs. mockups | ✅ approved 2026-12-05 (`phase-3-evidence/side-by-side/closure-2/`) |

## Phase 4 — Details form & autosave ✅ approved and complete (2026-12-04)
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

**Results** — full report: [docs/phase-4-report.md](docs/phase-4-report.md). **Phase 4 is approved and complete (owner, 2026-12-04).** The owner manually tested the deployed testing release on a real Android phone and a real iPhone and confirmed the exit criterion is satisfied. Product decisions Q-P4-1…9 are closed (`docs/open-questions.md`). Phase 5 is not started; the testing release is not Phase 10.
- **Testing release deployed:** https://shaadimitra.shaadi-mitra.workers.dev (Workers Static Assets,
  commit `c8e1647`); live smoke tests in `docs/phase-4-report.md` §11. Real-device testing passed (owner, 2026-12-04).
- Two-step form at `#/create` and `#/create/family` (step in the URL; step 2 gated on step 1), all
  fields exactly as listed, religion/complexion pickers with "Other", derived age, photo picker
  (selection only), inline bilingual validation with live-region announcements and focus
  handling, progress indicator, save status, Start over with a `<dialog>` confirmation.
- Rules in `src/state/formValidation.ts`; autosave/pagehide/recovery use the existing store.
  Small store changes: `saveState`, retry after a failed write, `initStore()` disposes a previous
  run (no duplicate listeners), the empty document after Start over is not written back.
- Seven-day draft expiry (explicit requirement; was found **missing**, implemented in review): drafts
  unchanged for > 7 days are erased at start, with their photo and a notice. See `docs/phase-4-report.md` §1.
- Other decisions taken without asking (age 18–100, required fields, …): Q-P4-1…9 in `docs/open-questions.md`.
- **Tests (final, after review corrections):** 265 unit (16 new for expiry); complete `form.spec.ts` (32 tests) —
  Chromium desktop 32/32, WebKit 31 (+1 skipped by design), Firefox 31 (+1), Pixel 7 emulation 30 (+2),
  iPhone 15 emulation 30 (+2); responsive matrix 25/25 (12 viewports × EN/HI, 5 form screens incl. all-errors
  states); Phase 1–3 regression: desktop 43 / mobile 33 pass (baselines compared, not regenerated),
  `site.spec` on Firefox/WebKit/iPhone emulation pass; PDF suite on Chromium, Firefox, WebKit, Pixel 7 and
  iPhone 15 emulation pass (skips: device-profile viewport tests; native print only in desktop Chromium);
  typecheck and build clean (JS 33.38 KB gz). Exact commands: `docs/phase-4-report.md` §4.
- Defects found by the verification and fixed (each with a regression test): footer `content-visibility` layout
  jump that made taps miss Continue (pre-existing Phase 3 defect); focus stolen from the first field on step
  change; focused field hidden under the phone tab bar; radio hit area 42 px.
- **Phase 3 browser-validation gap remains visible** (its own full browser suite was never run before its
  commit); Phase 4 only adds the runs listed above — see report §5.

**Exit criteria status**
| Criterion | Status |
|---|---|
| Step 1 and step 2 with every listed field, pickers + Other, Indian phone rule, inline bilingual errors, progress | ✅ |
| Debounced autosave, `pagehide` flush, restore on reload (both languages), Start over with confirmation, storage-unavailable warning | ✅ |
| Unit: phone formats, DOB future/too young, autosave debounce; E2E: reload restore, close-context recovery, storage-throws | ✅ |
| Accessibility: labelled inputs, `aria-live` errors, keyboard only | ✅ |
| Responsive (D21): both steps at all 8 viewports × EN/HI, ≥ 44 px, `tel`/`date`, Hindi labels never truncated | ✅ |
| **Data entered on mobile survives app switch / reload on a real Android and iPhone** | ✅ **passed** — manual test by the owner on a real Android phone and a real iPhone (reported 2026-12-04) |

## Phase 5 — Templates & live preview ✅ COMPLETE (2026-12-05)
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

**Closed 2026-12-05** on the owner's authorisation of final closure, which covers the visual baselines.
Last change: saved drafts are never shortened on load (report §13). Final tests: 340 unit; Chromium
desktop, Pixel 7 emulation, Firefox, WebKit and iPhone 15 emulation suites pass; the PDF-spike suite was
not re-run on the final code (owner asked for no further test runs). The notes below are history.

**Results (2026-12-04)** — full report:
[docs/phase-5-report.md](docs/phase-5-report.md). The owner reviewed all 32 scenarios and asked for two
corrections, now implemented: overflow never loses anything (every cut entry is named and shown in full
outside the page) and standard religion/complexion presets print in the biodata language (custom text
unchanged). Updated test counts: report §11.
- Four templates (one file each in `src/templates/`), live-text A4 page, builder with split view ≥ 1024 px
  and Form / Preview tabs below, design picker, overflow step-down (11 → 8.8 pt) with a bilingual
  "content too long" warning.
- Tests: 295 unit; `preview.spec.ts` 19 on Chromium desktop, Pixel 7 emulation, WebKit, Firefox and iPhone 15
  emulation; visual matrix 32 (16 for approval + 16 supplementary, Q-P5-1); responsive 25/25; earlier-phase
  and PDF suites pass; Phase 3 baselines unchanged.

**Exit criteria status**
| Criterion | Status |
|---|---|
| Template registry for the four originals; A4 page; EN/HI labels; split view / tabs; switcher keeps data; empty fields hidden; overflow handling | ✅ |
| Visual regression matrix; typing updates the preview within one frame; template switch preserves data | ✅ |
| Responsive (D21): exact 210:297 at every viewport, preview visible and scrollable at 320 px, split view only ≥ 1024 px | ✅ |
| **All 16 visual baselines approved by the owner** | ✅ closed by the owner's authorisation (2026-12-05); preset translation approved separately |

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
- **Developer-support popup** (owner requirement, noted 2026-12-05): to be built in this phase, not
  before. Its content, trigger and wording are not yet recorded in the repository; the owner supplies
  them when Phase 8 starts.
Both options from D20, for all 4 templates and both languages:
- **Primary "Download PDF"** (image-based): one tap, saves
  `<username>_BIO-DATA_ARIL-Labs.pdf` exactly. Buttons "Download English PDF" and
  "हिंदी PDF डाउनलोड करें".
- **Secondary "Print / Save as PDF"** (browser-native, vector), label and description per D22:
  "Best for selectable English text. Hindi text selection and copying may vary depending on
  your PDF viewer." No filename and no searchable-Hindi promise. Uses the JPEG print copies (D25).
- **Invisible text layer prototype (D24):** add selectable/searchable Hindi + English text to the
  image-based download without changing its appearance. Tests: text coordinates vs the visible
  lines, reading order, conjuncts, matras (incl. ि), reph and nukta, in pdf.js, PDFium and an
  ActualText-aware extractor. Not shipped or advertised until it passes.
- Remove the dev-only PDF lab once the production export replaces it.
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
- **Release validation (D26, outstanding from Phase 2):** real Android (Chrome), real iPhone
  (Safari), real Safari on macOS — download location and exact name, Hindi rendering, print sheet /
  dialog flow, timing and memory on a mid-range phone; Firefox native printing; Chrome/Edge viewer
  copy-paste of Hindi; physical A4 prints of all 8 combinations. Testing uses isolated browser
  profiles and programmatic PDF inspection only — never global keyboard injection or personal
  browser sessions.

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
