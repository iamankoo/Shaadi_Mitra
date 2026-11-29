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
    store.ts               Signals: document, ui language, storage status; actions; autosave
    migrations.ts          Upgrades older saved documents to the current schema
  storage/
    local.ts               localStorage read/write (debounced), quota handling
    photoStore.ts          IndexedDB wrapper for the photo blob
  features/
    splash/                Language choice + "Get Started"
    home/                  Homepage (hero, features strip, template gallery, CTA)
    form/                  Personal + Family detail steps, validation
    preview/               A4 preview, inline editing, customization panel
    photo/                 Upload, crop, zoom, pan, resize (pointer events + canvas)
    pdf/                   rasterize.ts, pdfWriter.ts, filename.ts, download.ts (primary),
                           print.ts + print.css (secondary)
  templates/
    registry.ts            Template metadata (id, names en/hi, background, palette, layout)
    layout/                Shared A4 page layout components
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
Returning users skip the splash and see a "Continue your biodata?" prompt if a draft exists.
A Hindi / English switch sits in the header on every screen, in the slot the mockups use for
"Login / Sign Up". There is no login, account icon or light/dark toggle anywhere (D1, D2).

### 5.2 Form → preview
Form inputs write into the document signal. The preview subscribes to the same signal, so it
re-renders immediately. Inline edits in the preview (`contenteditable` on value/label spans,
plain-text only) write back to the same fields — there is no second copy of the data.

### 5.3 Autosave and restore
- Every document change is saved to `localStorage` with a ~400 ms debounce, plus a flush on
  `visibilitychange`/`pagehide` (important on mobile, where tabs are killed without warning).
- The photo is stored as a `Blob` in IndexedDB (no base64 bloat, avoids the ~5 MB
  `localStorage` cap). The cropped output is regenerated from the original + crop rect.
- Load path: read JSON → validate → run `migrations.ts` → hydrate store. Corrupt data is
  discarded with a user-visible notice, never a crash.
- "Start over" clears both stores after confirmation.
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
| Text | Not selectable (image) | Vector; selectable/searchable where Hindi rendering is verified reliable |
| Availability | Every supported browser, one tap | Per-browser, as measured in Phase 2 |

**Primary — image-based download (method I)**
1. Rasterize the page to a canvas at print resolution (2480 × 3508 px ≈ 300 DPI; 200 DPI on
   memory-constrained phones) by serializing the DOM into an SVG `<foreignObject>` with fonts and
   images inlined (fallback: a dedicated Canvas 2D renderer from the same layout model — canvas
   text also uses the platform shaper, so Devanagari stays correct).
2. Encode as JPEG (quality ~0.92) and wrap in a single-page A4 PDF with an in-house minimal
   PDF writer (one `DCTDecode` image per page, no dependency).
3. Download via `Blob` + `<a download>` with the exact filename (§5.6).
- **Pros:** pixel-identical to the preview, one tap on every browser, exact filename.
- **Cons:** text is not selectable/searchable; larger files (~1–3 MB).

**Secondary — browser-native printing (method P)**
1. A print stylesheet hides the app chrome and prints only the A4 page:
   `@page { size: A4; margin: 0 }`, `print-color-adjust: exact` (so the navy templates'
   backgrounds print), fixed mm-based layout so print matches the preview.
2. `document.title` is temporarily set to `<username>_BIO-DATA_ARIL-Labs` as a best-effort
   suggestion (many browsers use it as the default name), then restored. The UI tells the user
   the name is chosen in the print dialog.
3. `window.print()`; the user picks "Save as PDF" (or a printer).
- **Pros:** vector output, sharp at any zoom, small files, text selectable and searchable,
  embedded fonts shaped by the browser, no extra code or dependencies.
- **Risks measured in Phase 2:** extracted Hindi text order (the ि matra is drawn before the
  consonant it follows, which some PDF generators store out of order), mobile support (iOS
  Safari has no direct "Save as PDF" in the print sheet), dark backgrounds dropped if the user
  unticks "Background graphics".
- The button is labelled "searchable" only on browsers where Phase 2 verified Hindi and English
  text extraction; it is hidden where print fidelity itself fails.

**Phase 2 results:** *to be recorded here (per-browser table).* If native printing cannot give
reliable searchable Hindi text anywhere, in-browser shaping (HarfBuzz WebAssembly) + vector PDF is
reported to the owner before any dependency is added.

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
Verified in every phase by `tests/e2e/responsive.spec.ts` (8 viewports × 2 languages).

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
