# Shaadi Mitra · शादी मित्र

**Free, bilingual (Hindi / English) marriage biodata maker by ARIL Labs.**

Create a beautiful, print-ready A4 marriage biodata in minutes. Choose a template, fill in your
personal and family details, add a photo, edit anything right on the preview, and download a
Hindi or English PDF.

> 🔒 **Private by design.** No login, no sign-up, no server, no database. Your details and photo
> never leave your device — everything runs in your browser and is saved only on your device.

**Status:** Phases 1 (foundation), 2 (PDF export methods), 3 (splash, homepage, gallery), 4 (two-step
details form with autosave) and 5 (four templates and a live A4 preview) are **complete**. The app is
published as a testing release, not the production release (Phase 10). Photo editing, inline
customization and PDF download are not built yet (Phases 6–8). See [Phases.md](Phases.md),
[docs/phase-3-report.md](docs/phase-3-report.md) and [docs/phase-5-report.md](docs/phase-5-report.md).

## Features (planned)

- Hindi or English, chosen at entry; switchable any time
- Personal details: name, gender, date of birth, religion, height, complexion, education,
  occupation, contact number, optional photo
- Family details: parents' names and occupations, sisters, brothers, family contact, address
- 4 templates: Shubh Aarambh (शुभ आरंभ), Royal Maroon (रॉयल मरून), Royal Dark Plain
  (रॉयल डार्क सादा), Royal Dark Traditional (रॉयल डार्क पारंपरिक)
- Live A4 preview with inline text editing and full customization: font size and style, text
  colour, spacing, alignment, field visibility, section order, photo position and size,
  template switching, and one-click restore of the original design
- Photo upload with crop, zoom, resize and reposition
- Hindi and English PDFs: **Download PDF** saves `<Name>_BIO-DATA_ARIL-Labs.pdf` in one tap;
  **Print / Save as PDF** uses your browser's print dialog — best for selectable English text;
  Hindi text selection and copying may vary depending on your PDF viewer (you choose the file
  name there)
- Automatic saving on your device; unfinished work is restored when you come back
- Fully responsive: works on every screen from 320px phones to large desktop monitors

## Tech at a glance

Static single-page app: **TypeScript + Preact + Vite**, hosted on **Cloudflare (Free plan)**
as static assets. No backend. Details in [architecture.md](architecture.md) and
[techstack.md](techstack.md).

## Getting started

Requirements: Node.js 22 or newer.

```bash
git clone https://github.com/iamankoo/Shaadi_Mitra.git
cd Shaadi_Mitra
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript checks only |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright; run `npx playwright install` once) |
| `PW_LITE=1 npx playwright test --project=desktop-chromium` | Low-memory browser tests: one worker, no lab build, no servers started — run `npx vite --port 5199 --strictPort` first |
| `npm run test:pdf` | PDF export tests only (all engines; add `PDF_CHANNELS=1` for installed Chrome/Edge) |
| `npm run build:lab` / `npm run preview:lab` | Build / serve the production build plus the dev-only PDF lab (`#/dev/pdf-lab`) |
| `npm run pdf:evidence` | Regenerate PDF samples, screenshots and timings into `phase-2-evidence/` (needs `preview:lab` on port 5299) |
| `npm run assets` | Regenerate optimized images (WebP for screen, JPEG print copies) from `assets/` — originals are never modified |
| `npm run deploy` | Build and deploy to Cloudflare (needs `npx wrangler login` once) |

## Project structure

```
assets/        Original design files (source material — never edited)
public/        Static files served as-is (_headers, optimized images, fonts)
src/           Application source (app, i18n, state, storage, features, templates, styles)
tests/         unit/ (Vitest) and e2e/ (Playwright)
scripts/       Dev helpers (asset optimization, Phase 2 PDF evidence)
```

## Deployment (Cloudflare Free plan)

The build output is plain static files. `wrangler.jsonc` serves `dist/` with Workers Static
Assets — no Worker code, storage or secrets.

```bash
npx wrangler login
npm run deploy
```

Alternatively, connect this GitHub repository in the Cloudflare dashboard with build command
`npm run build` and output directory `dist`.

## Testing release (Phases 3–5)

**Open: https://shaadimitra.shaadi-mitra.workers.dev** (Cloudflare Workers Static Assets, Free plan).
It is the static `dist/` described above; redeploy with `npm run deploy`. Drafts are stored per address,
so keep using this same URL while testing. This is a testing release, not the production release.

What to try on a real **Android (Chrome)** and **iPhone (Safari)**:
1. Choose a language, tap *Create Biodata*, fill step 1 (name, gender, date, religion, height, education,
   phone) and *Continue*; fill step 2.
2. **Draft survival:** switch to another app for a minute and return; reload; fully close the browser
   and reopen the site — values, step and photo should all be back.
3. Switch English ↔ Hindi: what you typed must not change.
4. Validation: press *Continue* with empty fields (errors in the chosen language, first bad field
   focused); try a 9-digit phone, a future date of birth, 25 brothers.
5. Keyboard and scrolling: numeric keypad for phone/counts, date picker for birth date; the keyboard
   must never hide the focused field; tapping *Continue* must not make the page jump.
6. *Start over*: Cancel keeps everything, confirm clears everything.
7. **Seven-day expiry without waiting:** drafts unchanged for more than 7 days are erased at start. On a
   desktop browser open DevTools → Application → Local Storage → `shaadi-mitra:document`, change
   `updatedAt` to a date 8 days ago, reload: the form is empty and a notice appears. (On a phone, do
   this with the site open in a desktop browser or remote-debugging; or trust the automated tests.)
8. Private browsing: a "Save unavailable" notice appears and the form still works.

Everything stays in the browser (localStorage + IndexedDB); nothing is uploaded. Full checklist:
[docs/phase-4-report.md](docs/phase-4-report.md) §9. Tell the maintainer what you saw; the exit
criterion is only met once real Android and iPhone runs pass.

## Templates and live preview (Phase 5)

On *Create Biodata* choose one of the four original designs and fill the form: the A4 page updates as you
type (side by side from 1024 px; *Form / Preview* tabs on phones). Empty fields are left off the page.
Standard religion/complexion choices print in the biodata language; text you type is never translated.
If the content cannot fit on one page even at the smallest size, the app names the entries and shows each
in full beside the page. PDF download of this page comes in Phase 8. Review images: `node scripts/phase-5-contact-sheet.mjs`.

## Privacy

- No accounts, cookies, analytics or trackers.
- All data stays in your browser (`localStorage` and IndexedDB on your device).
- A strict Content-Security-Policy blocks any connection to other servers.
- Use **Start over** in the app to erase your saved biodata from the device.

## License

© ARIL Labs. All rights reserved.
