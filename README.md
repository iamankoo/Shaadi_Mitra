# Shaadi Mitra · शादी मित्र

**Free, bilingual (Hindi / English) marriage biodata maker by ARIL Labs.**

Create a beautiful, print-ready A4 marriage biodata in minutes. Choose a template, fill in your
personal and family details, add a photo, edit anything right on the preview, and download a
Hindi or English PDF.

> 🔒 **Private by design.** No login, no sign-up, no server, no database. Your details and photo
> never leave your device — everything runs in your browser and is saved only on your device.

**Status:** Phases 1 (foundation) and 2 (PDF export methods) complete. Phase 3 (splash,
language choice, homepage, navigation and template gallery) built, awaiting review — see
[Phases.md](Phases.md) and [docs/phase-2-pdf-report.md](docs/phase-2-pdf-report.md).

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

## Privacy

- No accounts, cookies, analytics or trackers.
- All data stays in your browser (`localStorage` and IndexedDB on your device).
- A strict Content-Security-Policy blocks any connection to other servers.
- Use **Start over** in the app to erase your saved biodata from the device.

## License

© ARIL Labs. All rights reserved.
