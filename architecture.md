# Shaadi Mitra — Architecture

Shaadi Mitra by ARIL Labs is a **static, browser-only single-page app**. Every byte of user data
(form fields, photo, settings) is created, stored, rendered and turned into a PDF inside the
user's browser. There is no server code, no API, no database, no login and no analytics.

## 1. System overview

```
                 Cloudflare (Free plan)
         ┌────────────────────────────────────┐
         │  Workers Static Assets / CDN       │   HTML, JS, CSS, fonts, images only.
         │  (no Worker script, no KV/D1/R2)   │   Nothing user-specific is ever sent here.
         └──────────────────┬─────────────────┘
                            │ HTTPS GET (static files, cached immutable)
                            ▼
  ┌──────────────────────────────────────────────────────────────────────┐
  │ Browser                                                              │
  │                                                                      │
  │  UI (Preact components)  ◄──── state (signals) ────►  Autosave       │
  │   splash · home · form          BiodataDocument         localStorage │
  │   preview + inline edit         (single source           IndexedDB   │
  │   photo editor                   of truth)               (photo blob)│
  │        │                                                             │
  │        ▼                                                             │
  │  Template renderer ──► A4 page DOM (preview) ──► PDF export          │
  │                                         ├─ primary: rasterize → JPEG  │
  │                                         │   → PDF writer → download   │
  │                                         └─ secondary: native print    │
  │                                             (vector, selectable text) │
  └──────────────────────────────────────────────────────────────────────┘
```

## 2. Why this architecture

| Requirement | How the architecture meets it |
|---|---|
| No login / backend / database | Pure static build; Cloudflare only serves files. |
| Cloudflare Free Tier | Static assets with no Worker script are served without invocation billing; total build is a few MB, far below the 25 MiB per-file and 20,000-file limits. |
| Privacy-first | No network calls carry user data. A strict CSP (`connect-src 'self'`, `form-action 'none'`) enforces this at the browser level. |
| Autosave + restore | `localStorage` (structured JSON) + `IndexedDB` (photo blob). |
| Correct Hindi rendering in PDF | The PDF is produced from the browser's **own** text layout (which shapes Devanagari conjuncts and matras correctly), not from a PDF library's text engine (which does not shape Indic scripts). The primary download captures that layout as an image with the exact filename; the secondary native print keeps the text selectable/searchable (§5.5). |
| Lightweight | Preact + signals (~6 KB gz) is the only runtime dependency. Crop, storage and PDF writing are small in-house modules. |

## 3. Module layout

```
src/
  main.tsx                 Entry: mounts <App/>
  app/                     App shell, screen router (hash-based), layout
  i18n/
    index.ts               t(key), current UI language signal
    locales/en.ts          UI strings + biodata labels (English)
    locales/hi.ts          UI strings + biodata labels (Hindi)
  state/
    schema.ts              BiodataDocument types + version number
    validate.ts            Sanitizes untrusted saved data into a well-formed document
    formValidation.ts      Pure per-field rules of the details form (phone, DOB, height, names…)
    store.ts               Signals: document, ui language, storage status; actions; autosave
    migrations.ts          Upgrades older saved documents to the current schema
  storage/
    local.ts               localStorage read/write (debounced), quota handling
    photoStore.ts          IndexedDB wrapper for the photo blob
  features/
    splash/                Language choice + "Get Started"
    home/                  Homepage (hero, features strip, template gallery, CTA)
    form/                  EditorScreen (two steps, progress, save status, Start over), PersonalStep,
                           FamilyStep, reusable accessible fields, useStepForm (blur/continue
                           validation, live-region announcements, focus), PhotoSlot, ConfirmDialog
    preview/               BiodataPage (the A4 page), content.ts, fit.ts (overflow), PreviewPane
                           (uniform scaling, warnings), TemplatePicker, BuilderTabs
    photo/                 Upload, crop, zoom, pan, resize (pointer events + canvas)
    pdf/                   stage.ts, rasterize.ts, pdfWriter.ts, imagePdf.ts, download.ts
                           (primary); print.ts + print.css (secondary). Filename rule lives in
                           utils/filename.ts (shared by both).
    dev/                   Dev-only tools: type specimen, Phase 2 PDF lab (not in production)
  templates/
    types.ts               Template shape and A4 geometry (mm)
    template-1.ts … -4.ts  One definition per original design (artwork, palette, safe area,
                           painted header, photo slot, sizes)
    registry.ts            The four, in order
  styles/                  Design tokens (CSS custom properties), base, components
  utils/                   Dates/age, height formatting, sanitizing, debounce
public/
  images/                  Optimized, derived copies of design assets (WebP/AVIF/PNG)
  fonts/                   Self-hosted, subsetted WOFF2 files
  _headers                 CSP, caching and security headers for Cloudflare
assets/                    ORIGINAL design PNGs — source material, never modified, not shipped
scripts/optimize-assets.mjs  Generates public/images/* from assets/* (originals untouched)
tests/unit, tests/e2e      Vitest and Playwright suites
```

## 4. Data model

One versioned document is the single source of truth for form, preview, autosave and PDF.

```ts
interface BiodataDocument {
  schemaVersion: 1;
  updatedAt: string;                       // ISO timestamp
  personal: {
    name: string; gender: 'male' | 'female' | '';
    dateOfBirth: string;                   // ISO yyyy-mm-dd; age is derived, never stored
    religion: string; height: { feet: number | null; inches: number | null };
    complexion: string; education: string; occupation: string;
    contactNumber: string;
    hasPhoto: boolean;                     // blob lives in IndexedDB
  };
  family: {
    fatherName: string; fatherOccupation: string;
    motherName: string; motherOccupation: string;
    sisters: string; brothers: string;     // free text, e.g. "2 (1 married)"
    familyContactNumber: string; address: string;
  };
  photoCrop: { x: number; y: number; zoom: number } | null;   // crop inside the photo
  templateId: 'template-1' | 'template-2' | 'template-3' | 'template-4';
  outputLanguage: 'en' | 'hi';             // biodata labels/headings language
  customization: Customization;            // empty object = original design
}

// Every property is optional; anything absent falls back to the template's default.
// "Restore original design" simply resets this object (data is never touched).
interface TextStyle {
  fontFamily?: string; fontSizePt?: number; bold?: boolean; italic?: boolean;
  color?: string; align?: 'left' | 'center' | 'right';
}
interface Customization {
  fontScale?: number;                                  // global size multiplier
  styles?: Partial<Record<'heading' | 'label' | 'value', TextStyle>>;
  sectionStyles?: Partial<Record<SectionId, TextStyle>>;
  spacing?: { lineHeight?: number; sectionGapMm?: number };
  hiddenFields?: FieldId[];
  hiddenSections?: SectionId[];
  sectionOrder?: SectionId[];                          // 'personal' | 'family' | 'contact'
  labelOverrides?: Partial<Record<FieldId | SectionId, { en?: string; hi?: string }>>;
  photoFrame?: { xMm: number; yMm: number; widthMm: number; heightMm: number };
}
```

- Fields are exactly the locked list (D3): no predefined extras and no user-added custom fields.
- Customization is stored per document and applied on top of the selected template, so
  **template switching** keeps data and any compatible customization; values that do not fit
  the new template (e.g. a photo frame outside its safe area) are clamped.

- **UI language** (app chrome) and **output language** (biodata labels) are separate, so a
  Hindi-speaking user can still download an English biodata and vice-versa.
- **Hindi PDF rule (D4):** labels and headings are translated; user-entered values are
  reproduced **exactly as typed** — no translation, transliteration, digit conversion or case
  change. Inline-edited labels keep a separate `en`/`hi` override so editing one language never
  changes the other.

## 5. Key flows

### 5.1 Entry and language
Splash → user picks हिन्दी / English → stored in `localStorage` → Home in that language.
Before a choice, the splash text is shown in the browser's language (Hindi if
`navigator.languages` includes `hi`, else English); nothing is saved until a button is pressed.
A deep link opened before choosing (e.g. `#/help`) continues to that page after the choice.
Returning users skip the splash and see a "Continue your biodata?" prompt if a draft exists
("Start a new biodata" asks for confirmation before erasing). `#/welcome` reopens the splash.
A Hindi / English switch sits in the header on every screen, in the slot the mockups use for
"Login / Sign Up". There is no login, account icon or light/dark toggle anywhere (D1, D2).
While the biodata is still empty, its output language follows the UI language; after content
is entered, or after the user picks the biodata language on the Create Biodata screen, it is kept.

**Routes (Phase 3).** `#/welcome` splash · `#/` home · `#/templates`, `#/features`, `#/help`
(homepage sections — owner decision, Phase 0 question 3 — the page scrolls to the section) ·
`#/create` Create Biodata, step 1 · `#/create/family` step 2 (the step is part of the URL, so a
reload or the browser Back button returns to the right step). Navigation: top bar from 1024 px, bottom tab bar below
(Home, Biodata, Templates, Features, Help). Focus moves to the new screen on screen changes.
The gallery's selection writes `templateId` into the one `BiodataDocument` (autosaved).
`#/create` shows the chosen design and biodata language (changeable) above the two-step
details form (§5.2). Step 2 is only reachable once step 1 is valid.

### 5.2 Details form (Phase 4)
Two steps on one screen, both writing straight into the one `BiodataDocument` (no form-local
copy of the data; the UI keeps only *touched / attempted* flags and the "Other" picker mode).
- **Step 1 Personal:** name, gender, date of birth (+ derived age, never stored), religion,
  height (feet + inches selects), complexion, education, occupation, contact number, photo picker.
  **Step 2 Family:** father/mother name and occupation, sisters, brothers, family contact, address.
- **Rules** live in `state/formValidation.ts` (pure, shared by UI and tests). An error is shown
  after blur or a Continue attempt, is recomputed from the document on every render (so it clears
  the moment the value is valid), is linked with `aria-describedby`, announced in one polite
  live region, and the first invalid control receives focus. Typed values are never altered by
  validation. Messages are keys of `dictionary.validation` (EN + HI).
- **Religion / complexion** pickers store the *label that was picked or typed* plus how it was chosen
  (`religionChoice` / `complexionChoice`: `preset` | `custom`; optional, no schema bump). Only a
  recorded preset prints in the biodata language (Q-P5-5); typed text prints exactly (D4). Drafts saved
  without the record are ambiguous when the text equals a preset label, so they print as stored and the
  form explains how to pick the preset.
- **Saved text is never shortened.** Input limits apply to typing only; loading a draft keeps every
  character, however long, and the form asks the user to shorten an over-long value themselves.
- **Save status** (`saveState` signal): idle · saving · saved · unavailable · failed. "Saved" is
  only shown after a write succeeded.

### 5.2b Form → preview (Phase 5)
- **One source of truth.** The form writes the `BiodataDocument` signal; `PreviewPane` renders
  `BiodataPage` straight from it. No copy, no refresh button: Preact renders in a microtask and the
  fit runs in a layout effect, so the page is up to date before the next animation frame.
- **Page.** `content.ts` (pure) turns the document into title, sections and rows: empty fields and
  sections are omitted; predefined headings, labels, gender, age and height units use the biodata
  language; typed/picked values are passed through unchanged (`white-space: pre-wrap`). The page is
  210 × 297 mm in absolute units with the artwork as an `<img>` layer and live text on top, restricted
  to boxes, images, borders and text (what the Phase 2 rasterizer and print path support).
- **Safe areas** are per template, measured on the derived artwork; a unit test asserts that no
  border, corner-ornament or header ink lies inside them.
- **Scaling.** Only a CSS transform: width-fit on phones, width- and height-fit in the sticky desktop
  column; the page itself never reflows.
- **Overflow** (`fit.ts`): font steps 1 / .95 / .9 / .85 / .8 of 11 pt, measured in unscaled layout
  pixels, re-run on every change and when fonts load. Beyond the last step the page ends at the safe
  area and the app shows every affected entry **in full** outside the document (Q-P5-4); in the split
  view that column then scrolls by itself.
- **Layout.** Split view from 1024 px; below, Form / Preview tabs. Both panels stay mounted (the hidden
  one is `visibility: hidden`, zero height), so step, typed values, errors and overflow detection
  survive switching. The tab is view state only; the step stays in the URL.
- **Photo** is read from IndexedDB into an object URL (`usePhotoUrl`); a `photoVersion` signal makes a
  *replaced* photo reload (Phase 4 kept showing the old thumbnail). An unreadable photo is omitted
  from the page and reported beside it.
- The Phase 2 PDF lab still renders its own two-template spike page; Phase 8 exports `BiodataPage`.

Form inputs write into the document signal. The preview subscribes to the same signal, so it
re-renders immediately. Inline edits in the preview (`contenteditable` on value/label spans,
plain-text only) write back to the same fields — there is no second copy of the data.

### 5.3 Autosave and restore
- Every document change is saved to `localStorage` with a ~400 ms debounce, plus a flush on
  `visibilitychange`/`pagehide` (important on mobile, where tabs are killed without warning).
  `initStore()` registers each listener once: a second call first disposes the previous run.
- A failed write (quota or a transient error) is reported (`saveState` = failed/unavailable) and
  retried on the next change; only "no storage object" and "saved by a newer app" stop writes.
- The photo is stored as a `Blob` in IndexedDB (no base64 bloat, avoids the ~5 MB
  `localStorage` cap). The cropped output is regenerated from the original + crop rect.
- **Draft expiry:** a saved draft whose `updatedAt` is more than 7 days old is erased at start-up
  (`loadDocument(storage, now)` → `expired`; its photo is removed too and a notice is shown).
  Every change re-stamps `updatedAt`, so editing restarts the 7 days; viewing does not. A missing,
  invalid or future date is kept, and data from a newer app version is never deleted. Migrations
  must preserve `updatedAt` (the check runs on the migrated data).
- Load path: read JSON → validate → run `migrations.ts` → hydrate store. Corrupt data is
  discarded with a user-visible notice, never a crash.
- "Start over" clears both stores after confirmation (native `<dialog>`; focus starts on Cancel
  and returns to the button). The fresh empty document it installs is not written back.
- If storage is unavailable (private mode, quota), the app keeps working in memory and shows a
  non-blocking warning.

### 5.4 Photo editing
`<input type="file" accept="image/*">` → decode with `createImageBitmap` (EXIF orientation
honoured) → downscale very large images to ≤ 2000 px long side → editor with pointer-event
pan, wheel/pinch zoom and a fixed-aspect crop frame → crop rect saved in the document.
Nothing is uploaded anywhere.

### 5.5 PDF export

Two export options ship (owner decisions D7 + D20). Both start from the same A4 page
(210 × 297 mm) built by the template components used in the preview, with all fonts loaded
(`document.fonts.ready`) and images decoded.

| | **Primary: "Download PDF"** (method I) | **Secondary: "Print / Save as PDF"** (method P) |
|---|---|---|
| How | Image-based PDF generated in the browser | Browser-native printing |
| Filename | Exactly `<username>_BIO-DATA_ARIL-Labs.pdf` | Suggested only; chosen in the browser's dialog — **no exact filename promised** |
| Text | Not selectable (image) | Vector; selectable/searchable for English; Hindi depends on the PDF viewer (Phase 2) |
| Availability | Every supported browser, one tap | Every browser (offered as a secondary option) |

**Primary — image-based download (method I)**
1. Render the page off-screen at its natural A4 size (`pdf/stage.ts`), so the output never
   depends on the viewport or on how the preview is scaled.
2. Rasterize it with the **Canvas 2D renderer** (`pdf/rasterize.ts`, chosen in Phase 2) at
   2480 × 3508 px ≈ 300 DPI (1654 × 2339 ≈ 200 DPI fallback for memory-constrained phones):
   boxes, borders, images (`object-fit`) and text are drawn at the positions the browser computed
   for the live page; each visual line of text goes through `fillText`, i.e. the browser's own
   shaper, so Devanagari is exactly as on screen. (An SVG `foreignObject` renderer was measured
   in Phase 2 and removed (D23): missing web-font text in Chromium, wrong scale in WebKit.)
3. Encode as JPEG (quality 0.92) and wrap in a single-page A4 PDF with the in-house writer
   (`pdf/pdfWriter.ts`: one `DCTDecode` image, bytes embedded unchanged, `/Title`, `/Lang`).
4. Download via `Blob` + `<a download>` with the exact filename (§5.6).
- **Pros:** matches the preview (automated pixel check), one tap on every browser, exact
  filename, byte-identical output at any viewport.
- **Cons:** text is not selectable/searchable; 0.7–1.3 MB.

**Secondary — browser-native printing (method P)**
1. A clone of the A4 page is placed in `#print-host` (a direct child of `<body>`); the print
   stylesheet hides everything else: `@page { size: A4; margin: 0 }`, `print-color-adjust:
   exact`, fixed mm-based layout so print matches the preview. The template artwork is an
   `<img>`, not a CSS background, so it prints even with "Background graphics" switched off.
   Images with `data-print-src` switch to their JPEG print copy in the clone (D25; generated by
   `npm run assets`, q90 4:4:4) and the print waits for them to decode: browsers embed JPEG
   unchanged but re-encode WebP losslessly (print PDF 2.5–2.8 MB → 0.65–0.75 MB).
2. `document.title` is temporarily set to `<username>_BIO-DATA_ARIL-Labs` as a best-effort
   suggestion (many browsers use it as the default name), then restored. The UI never promises
   a filename. Description (D22): "Best for selectable English text. Hindi text selection and
   copying may vary depending on your PDF viewer."
3. `window.print()`; the user picks "Save as PDF" (or a printer).
- **Pros:** vector output, sharp at any zoom, English text selectable and searchable,
  embedded fonts shaped by the browser, no extra code or dependencies.
- **Cons:** Hindi copy/search depends on the PDF viewer (below); no exact filename; the user
  goes through the print dialog.

**Phase 2 results** (full report: [docs/phase-2-pdf-report.md](docs/phase-2-pdf-report.md)):

| Environment (kind) | Method I: Hindi / English, A4, exact filename | Method P: one A4 page, fonts embedded, artwork printed | Method P: text extraction |
|---|---|---|---|
| Chrome 158 desktop (real) | ✅ | ✅ | EN ✅ · HI ✅ with `/ActualText` |
| Edge 158 desktop (real) | ✅ | ✅ | EN ✅ · HI ✅ with `/ActualText` |
| Chromium 159 (Playwright) | ✅ | ✅ | EN ✅ · HI ✅ with `/ActualText` |
| Firefox 159 (Playwright build) | ✅ | not tested (cannot be automated) | — |
| WebKit 27.2 on Windows (≠ Safari) | ✅ | not tested | — |
| Android Chrome — Pixel 7 **emulation** | ✅ (0.9–1.1 s at 4× CPU slowdown) | not tested | — |
| iOS Safari — iPhone 15 **emulation** (WebKit) | ✅ | not tested | — |
| Safari macOS, real Android / iPhone | **not available** | not available | — |

- Chromium stores Hindi clusters' logical text in `/ActualText`: extraction is correct in
  viewers that read it (Acrobat, poppler; PDFium expected — copy not verifiable by automation)
  and **broken in pdf.js** (Firefox's viewer: ि matra and reph lost). English is correct in all.
- Labelling (D22): selectable text claimed for English only; no searchable-Hindi or filename
  promise.
- HarfBuzz is not used (a shaped vector PDF has the same viewer problem). **Phase 8 (D24):**
  prototype an invisible Hindi + English text layer on the image PDF (OCR-style, glyph-less
  font, Unicode in logical order); no visual change; shipped and advertised only after tests of
  coordinates, reading order, conjuncts, matras, reph and nukta pass.
- **Release validation still outstanding (D26, Phase 8):** real Android, real iPhone, real
  Safari, physical A4 prints.

All processing stays on the device for both options (D8): native printing hands the page only to
the operating system's print/save dialog.

### 5.6 Filename rule
`<username>` = the Name field, trimmed, whitespace collapsed to `_`, characters illegal in file
names (`\ / : * ? " < > |` and control chars) removed, Devanagari kept, max 60 chars. Empty name
→ `Biodata`. Example: `Rahul Sharma` → `Rahul_Sharma_BIO-DATA_ARIL-Labs.pdf`.

## 6. Templates

There are exactly **four templates, one per original file, each a separate design (D6).** No
template is invented or merged. Each = a background image derived from `assets/template N.png`
(originals untouched) + a default palette + layout rules (safe content area, header area, photo
slot). Biodata text is always live text on top of the artwork; text already in the artwork
(the Ganesha invocation in templates 1 and 4) is kept as designed.

| id | Source asset | Design | Default ink | Name (EN / HI, D19) |
|---|---|---|---|---|
| template-1 | template 1.png | white, brown-gold ornamental corners, Ganesha header + large watermark, "ॐ गणेशाय नमः" | dark maroon | Shubh Aarambh / शुभ आरंभ |
| template-2 | template 2.png | white, maroon double border with floral corners | maroon | Royal Maroon / रॉयल मरून |
| template-3 | template 3.png | navy `#00071b`, gold double border, side diamonds, no header | gold / ivory | Royal Dark Plain / रॉयल डार्क सादा |
| template-4 | template 4.png | navy `#000616`, gold double border, Ganesha header, "ॐ गणेशाय नमः" | gold `#d6933c` / ivory | Royal Dark Traditional / रॉयल डार्क पारंपरिक |

The homepage gallery shows these four real artworks; the mockups' maroon "Classic" card is not
reproduced because no such template exists.

## 7. Responsive layout

**Owner decision D21: fully responsive, mobile-first, 320px → 1920px+, Hindi and English.**
Base CSS targets a 320 px phone; `min-width` media queries enhance larger screens
(breakpoints 400, 768, 1024, 1440 px). Rules: no horizontal overflow (long unbroken text wraps
with `overflow-wrap: anywhere`), every tappable control ≥ 44 × 44 px (`--touch-target`),
images keep their aspect ratio (explicit width/height attributes, `object-fit` where boxed),
safe-area insets respected on notched phones, typography and spacing scale with the viewport.
Verified in every phase by `tests/e2e/responsive.spec.ts` — since Phase 3, 12 viewports (320,
360, 375, 390, 412, 414, 768, 1024, 1280, 1366, 1440, 1920 px) × 2 languages, also checking
clipped text, overlapping parts, A4 template-card proportions and the navigation mode.

- **Splash / homepage (Phase 3):** below 360 px the hero stacks (copy, buttons, photo); from
  360 px the arched photo sits beside the copy with the buttons below (mobile mockup); from
  768 px the desktop composition. Feature strip 2 × 2 below 400 px, then 4 columns. Template
  gallery 2 columns below 600 px (readable cards), 4 from 600 px; cards keep A4 proportions.

- **Desktop (≥ 1024 px):** form on the left, live A4 preview on the right (scaled to fit).
- **Tablet / mobile:** stepper form; preview on its own tab; bottom navigation bar as in the
  mobile mockups. The A4 page is CSS-scaled, never re-flowed, so the PDF matches the preview.

## 8. Security and privacy

All personal data stays in the browser (D8): it exists only in page memory, `localStorage`,
IndexedDB and the PDF the user saves. Nothing is sent to Cloudflare or any other server.

- CSP in `public/_headers` blocks any third-party script, font or connection.
- No cookies, no analytics, no third-party embeds, no CDN fonts (all self-hosted).
- User text is rendered as text (never `innerHTML`); `contenteditable` is restricted to
  plain-text paste.
- A visible privacy note: "Your details never leave this device."

## 9. Deployment

`npm run build` → `dist/` → `wrangler deploy` (Workers Static Assets) or connect the GitHub repo
to Cloudflare for automatic builds. The config has no Worker script, no bindings and no
secrets, so it stays within the Free plan.
