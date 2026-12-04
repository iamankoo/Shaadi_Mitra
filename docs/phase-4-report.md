# Phase 4 — Details form & autosave: report

_Built 2026-12-02, review corrections applied the same day; product decisions approved by the owner for a testing release. The real-device exit
criterion was **met on 2026-12-04** by the owner's manual real-device testing (§12); Phase 4 is approved._

## 1. Seven-day draft expiry — investigation and outcome

**Requirement:** explicit in the original Phase 4 brief ("preserve the seven-day draft expiry").

**Investigation (all negative).** Searched the Phase 1 storage code (`storage/local.ts`,
`photoStore.ts`), the store, migrations, schema/validation, `Phases.md`, `architecture.md`,
`README.md`, `docs/`, the local `memory.md`/`summary.md`, and git history (`git log -S"expir"`,
`--grep`). **No expiry was ever implemented, documented or planned**; Phase 1 (`4540c5a`) and
Phase 3 (`d0bfe7f`) keep a draft until the user erases it. The first Phase 4 report was right
that none existed, but wrong to leave it at that: the requirement was explicit, so it is now implemented.

**Implemented (existing architecture only — no new storage):**
- `src/storage/local.ts`: `DRAFT_MAX_AGE_DAYS = 7`, `isDraftExpired(updatedAt, now)`,
  `loadDocument(storage, now)` → new result `expired`. The check runs on the *migrated* data.
- `src/state/store.ts`: on `expired` the draft **and its photo** are erased, the form starts clean,
  `saveState` stays `idle` (nothing is claimed as saved), `StoreOptions.now` allows controlled time.
- `StorageNotice` + EN/HI string `storage.expired`: "…had not been changed for more than 7 days, so it
  was erased from this device."

**Behaviour:** measured from the document's own `updatedAt`, which every change re-stamps — so
editing restarts the seven days, merely opening the draft does not. Exactly 7 days is kept; one
millisecond more expires. Data from a **newer app version is never deleted**, however old. A
missing, invalid or future date (clock moved back) is **kept** — when in doubt the user's data
stays. If the erase itself fails (blocked storage) nothing throws and it is simply retried at the
next start. Checked at start-up only (not while a tab stays open). Preferences (language) never
expire. Schema and migrations are unchanged and still pass; future migrations must preserve `updatedAt`.

**Tests (controlled timestamps, no real waiting):** `tests/unit/draftExpiry.test.ts` — 16 tests:
the rule and its boundaries (6 d 23 h, exactly 7 d, 7 d + 1 ms, 30 d), missing/invalid/future dates,
newer-version data, corrupt data, failed erase, migration path, startup with photo removal, restore
at day 6 with photo, edit-restarts-the-clock (day 0 → 6 → 12 kept → 14 expired), saving normally after
expiry, unavailable storage. Browser: `form.spec.ts › seven-day draft expiry` (8 days → erased + notice
in EN and HI; 6 days → restored, no notice).

## 2. What was built (unchanged from the first report, summarised)

`#/create` (step 1) and `#/create/family` (step 2) on the one `BiodataDocument`; shared pure rules in
`src/state/formValidation.ts`; bilingual labels/errors/status/dialog; blur + Continue validation with
`aria-describedby`, a polite live region and focus on the first invalid field; religion/complexion
pickers with "Other"; derived age (never stored); height selects; photo picker (selection only);
progress indicator; save status (idle/saving/saved/unavailable/failed); Start over `<dialog>`; retry
after a failed write; single `pagehide` listener. Validation table and field rules: see
`src/state/formValidation.ts` and `docs/open-questions.md` (Q-P4-1/2/6/7).

## 3. Defects found while completing the verification (all fixed, all covered by tests)

1. **Footer layout jump (pre-existing Phase 3 defect, exposed by the long form).** The footer used
   `content-visibility: auto` with a 140 px placeholder taller than its real height. When a click
   scrolled the footer near the viewport the page shrank ~90 px, the scroll position was clamped and
   the content moved while the pointer was down — the tap **missed Continue** (reproduced 5 of 5 in
   WebKit). Fix: `main[data-screen='editor'] ~ .site-footer { content-visibility: visible }` (the
   owner-approved optimisation stays everywhere else; the Home page keeps the same smaller latent
   risk at its very end). Test: `scrolling toward the footer never changes the page height` — shown to
   fail without the fix.
2. **Focus stolen on step change.** Moving focus to the step heading could take focus from a field the
   user had already tapped, silently swallowing the first keystrokes (first field lost its text in
   ~1 of 3 iPhone-emulation runs). Fix: the heading only takes focus when nothing deliberate has it.
   Test: `typing into the first field immediately after Continue is never lost` — fails (2 of 16)
   without the fix, 0 of 16 with it.
3. Earlier in the phase: focused field hidden under the phone tab bar (phones-only `scroll-padding-bottom`);
   radio hit area 42 px; dialog focus on WebKit; a self-inflicted top scroll padding that broke the PDF
   preview screenshots (removed).

## 4. Commands and results (this machine, final runs after the last code change)

Low-memory mode: `npx vite --port 5199 --strictPort` (dev server) and `PW_LITE=1 npx playwright test …`
(one worker, no lab build; Chromium and `site-*` projects only). PDF runs use the repo's normal config
(builds the production lab bundle; dev server stopped first).

| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npx vitest run` | **265 passed** (11 files; 249 → +16 expiry) |
| `npm run build` | clean, JS 33.38 KB gzip (Phase 3: 25.74) |
| `PW_LITE=1 npx playwright test --project=desktop-chromium tests/e2e/form.spec.ts` | **32 passed** |
| `… --project=mobile-chromium tests/e2e/form.spec.ts` (Pixel 7 emulation) | 30 passed, 2 skipped by design (desktop-only keyboard test; persistent-profile test) |
| `… --project=site-webkit tests/e2e/form.spec.ts` | **31 passed, 1 skipped by design — complete file** (WebKit on Windows is not Safari) |
| `… --project=site-firefox tests/e2e/form.spec.ts` | 31 passed, 1 skipped by design |
| `… --project=site-iphone15-emulated tests/e2e/form.spec.ts` | 30 passed, 2 skipped by design (emulation, not a device) |
| `… --project=desktop-chromium tests/e2e/responsive.spec.ts` | **25 passed** — 12 viewports (incl. the 8 required) × EN/HI × 10 screens incl. 5 form screens with all errors showing |
| desktop-chromium: site + foundation + petals + visual | 43 passed (8 visual baselines compared, **not regenerated**) |
| mobile-chromium: same four files | 33 passed, 10 skipped by design |
| `site.spec.ts` on Firefox / WebKit / iPhone 15 emulation | 16 / 16 / 15 passed (1 skipped on iPhone) |
| PDF: `npx playwright test --project=pdf-firefox --project=pdf-webkit --workers=1` | 18 passed, 8 skipped |
| PDF: `--project=pdf-chromium --project=pdf-pixel7-emulated --project=pdf-iphone15-emulated` | 29 passed, 10 skipped |

PDF skips, exact reasons (`tests/e2e/pdf.spec.ts`): `viewport is fixed by the device profile` (viewport-comparison
tests on phone profiles) and `Playwright can only print to PDF with desktop Chromium engines` (native print in
Firefox/WebKit). Installed Chrome/Edge PDF channels (`PDF_CHANNELS=1`) were not re-run.

Evidence screenshots (320 px and 1920 px, EN/HI, five form screens): `phase-4-evidence/screens/` (git-ignored).

**Test changes:** only legitimate ones — Phase 3's "form not available yet" assertions were replaced, three
locators were made `exact` because a second "language" group now exists, a test-only false positive on a
Vite timestamp was fixed, and two seeding races in the responsive spec were fixed. No assertion was
weakened or removed, no test skipped to obtain a pass, no baseline regenerated.

## 5. Phase 3 browser-validation gap — still visible

Phase 3's own record shows its full browser suite was **not run** before its commit (low memory). That
gap is not closed by Phase 4. What now exists on top of the Chromium results: `site.spec.ts` was run on
Firefox, WebKit and iPhone emulation (above) and the PDF suite on Firefox/WebKit/Chromium/phone
emulations. What was **not** re-run: Phase 3's `foundation`, `petals` and `visual` specs outside
Chromium (they are Chromium-only by configuration), Chrome/Edge channel runs, and any real device. So
"Phase 3 fully validated across browsers" is **not** claimed.

## 6. The nine Phase 4 decisions (exact current values; source: `docs/open-questions.md`)

Classification — **E** explicitly specified in the original requirements · **D** reasonable implementation
default · **N** new product decision that needs your approval.

| # | Current value | Class |
|---|---|---|
| Q-P4-1 | Age must be **18–100** (limits are constants in `formValidation.ts`) | **N** — the brief says "minimum-age rule" and "too young" but no number was ever decided; 18 is the legal minimum for women |
| Q-P4-2 | **Required:** name, gender, DOB, religion, height (feet), education, contact · father's name, mother's name, address. **Optional:** complexion, occupation, inches, parents' occupations, sisters, brothers, family contact (validated when filled) | **N** — the brief says "required-field validation for the appropriate fields" without listing them |
| Q-P4-3 | **Seven-day expiry implemented** as in §1 | **E** (the requirement) — the exact semantics (measured from last change, erases photo too, notice, keep-when-in-doubt) are **D**; tell me if you want it measured from creation instead |
| Q-P4-4 | "Finish" validates step 2 and shows a "details complete" panel; no preview yet | **D** (no preview exists until Phase 5) |
| Q-P4-5 | Religion/complexion store the label picked (in the UI language at that moment) or the typed text; a preset is recognised in either language | **D** (follows D4: values print as entered) |
| Q-P4-6 | Phone: exactly 10 digits, optional `+91`, spaces/hyphens and Devanagari digits tolerated, text stored as typed; first digit not limited to 6–9 | **E** for "10 digits, optional +91"; the rest **D** |
| Q-P4-7 | Sibling counts are whole numbers 0–20; "married" free text dropped | **E** ("non-negative whole numbers"); the 20 limit is **D** |
| Q-P4-8 | Photo slot accepts any image ≤ 15 MB, stored unchanged | **D** (selection only per the brief; limit is mine) |
| Q-P4-9 | Real-device criterion passed (owner, 2026-12-04, §12); checklists in §9 | **E** |

Items needing your approval: **Q-P4-1** and **Q-P4-2** (and, only if you disagree, the "from last change"
semantics of Q-P4-3). Nothing else changes a product requirement.

## 7. Accessibility and responsive summary

Labels/legends on every control; keyboard-only path tested; errors in `aria-describedby` and a polite live
region; focus visible; 44 px targets; `date`/`tel`/`numeric` keyboards; flowers never cover controls;
no horizontal overflow, clipping or overlap at 12 viewports in English and Hindi (§4).

## 8. Known limitations

- Date-picker appearance follows the browser's own locale, not the page language.
- Preset religion/complexion values stay in the language they were picked in.
- Expiry is checked at start-up only; the Home page's footer keeps its small latent size-estimate jump.
- WebKit on Windows, iPhone/Pixel emulation and desktop browsers are **not** Safari or real phones.
- Photo: any image ≤ 15 MB, no crop/zoom (Phase 6).

## 9. Manual device validation checklist (run by the owner — result in §12)

Exit criterion: *data entered on mobile survives app switch / reload on a real Android and iPhone.*
Browser emulation does **not** satisfy it. Use the deployed or LAN-served build.

**Real Android (Chrome)** — 1. Open the site, choose a language, tap Create Biodata. 2. Fill name, gender,
date, religion, height, education, phone (numeric keypad for the phone, date picker for DOB). 3. Switch to
another app for ≥ 1 minute (open a few heavy apps), return: values still there? 4. Swipe the browser away,
reopen: values and step restored? 5. Continue to Family, type an address, press Home immediately, reopen:
kept? 6. Pull to refresh: restored. 7. Switch language: values unchanged. 8. Start over → Cancel keeps data,
confirm clears it. 9. The keyboard never hides the focused field or Continue. 10. Tap Continue at the bottom
of the page repeatedly: the page must not jump under your finger.

**Real iPhone (Safari)** — repeat 1–10; also: swipe up to close Safari and reopen; lock the phone mid-typing
and unlock; Private Browsing (a "Save unavailable…" notice should show and the form must still work); the
date picker, `+91` numbers and Hindi-keyboard digits.

**Expiry (any device)** — to see it without waiting a week: in DevTools → Application → Local Storage →
`shaadi-mitra:document`, edit `updatedAt` to a date 8 days ago, reload: the form is empty with the notice.

**Desktop** — fill both steps; reload on each step; close the tab mid-typing and reopen; Tab through the form;
switch EN/HI; Start over; DevTools → Network shows no request carrying form data.

## 10. Final verification for the testing release (2026-12-02, no source change since §4)

Re-run in full after the owner approved the decisions (`docs/open-questions.md`, Q-P4-1…8 approved, Q-P4-9 pending):

| Check | Result |
|---|---|
| `npm run typecheck` / `npx vitest run` / `npm run build` | clean / **265 passed** (incl. 58 in the expiry, storage, migration and store files) / clean, JS 33.38 KB gzip |
| complete `form.spec.ts`: Chromium / Pixel 7 emu / WebKit / Firefox / iPhone 15 emu | 32 / 30 (+2 skipped) / 31 (+1) / 31 (+1) / 30 (+2) passed |
| `responsive.spec.ts` (EN + HI, 12 viewports, 5 form screens) | 25 passed |
| Chromium regression (site + foundation + petals + visual), desktop / mobile | 43 passed / 33 passed (+10 skipped by design); baselines compared, **not regenerated** |
| `site.spec.ts` Firefox / WebKit / iPhone 15 emu | 16 / 16 / 15 passed |
| PDF suite (Chromium, Firefox, WebKit, Pixel 7 emu, iPhone 15 emu) | 47 passed, 18 skipped by design |

Confirmed: no network API (`fetch`, XHR, beacon, WebSocket) in `src/`; the privacy test shows no form value
in any request and no request to another origin; no backend or database; dependencies unchanged (`preact`,
`@preact/signals` only); original 12 design PNGs, the 8 floral sprites and the 8 visual baselines unchanged;
no secrets, e-mail address or local-only file in the changed/new files; `live-effect/`, `memory.md`,
`summary.md`, `phase-*-evidence/` are git-ignored.

**Phase 3 browser-test gap is still open** (its full browser suite was not run before its commit); the
runs above do not retroactively close it (see §5).

## 11. Deployment (testing release) — status

Configuration found: Cloudflare **Workers Static Assets** (`wrangler.jsonc`, project name `shaadimitra` (renamed from `shaadi-mitra` at the owner's request so the URL reads ShaadiMitra; Cloudflare hostnames are lowercase),
`dist/`, SPA fallback), no Worker script, no bindings, no secrets; `public/_headers` carries the CSP and
security headers. `npm run deploy` = `npm run build && wrangler deploy`. Cloudflare Pages is not configured.

**Deployed** after the owner authorized Cloudflare (`wrangler login`). Before deploying, the Worker did not
exist on the account (no deployment history).

| Item | Value |
|---|---|
| Testing URL | **https://shaadimitra.shaadi-mitra.workers.dev** |
| Project (Worker) name | `shaadimitra` — Workers Static Assets, Free plan, no bindings |
| Deployed commit | `c8e16477e365f0a6b9e77eaafbccb46d5151e696` (`npm run deploy`, 63 files uploaded) |
| Cloudflare version ID | `9fbfbb95-bab1-46be-815a-5ec30a304c83` |

HTTPS was not available for the first moments after the first deploy (the certificate for the new
subdomain was still being issued); it answered within a minute of polling.

### Smoke tests against the live URL (temporary scripts, not committed)

| Check | Result |
|---|---|
| HTTPS 200; CSP, `Referrer-Policy`, `nosniff`, `Permissions-Policy` as in `public/_headers`; immutable caching of assets and fonts; unknown paths fall back to the app | pass |
| All 63 deployed files byte-identical to the local build | pass |
| Browser run — splash, floral effect, English, fonts and images, direct load + refresh of `#/create` and `#/create/family`, draft in `localStorage`, photo surviving reload (IndexedDB), Hindi with values untouched, Start over, no foreign requests | Chromium 25/25 · WebKit 25/25 · Firefox 23/24 (see below) |
| Pixel 7 emulation (inside the Chromium and WebKit runs): Hindi form, no horizontal overflow | pass |
| A browser given `http://` ends up on `https://` (secure context); `ShaadiMitra` in capitals resolves | pass (Chromium) |

Runs that did not pass first time, on a slow local connection: one Chromium run listed a failed petal image
request (the file serves 200 and the re-run was clean); two WebKit runs hit a 30 s load timeout or the
script's own missing wait before the Hindi check (clean after the script was corrected; the app was not
changed). The one Firefox miss is a console message "Image corrupt or truncated" for
`template-4-thumb.webp`, logged when a navigation in the script aborted that download; the live file is
byte-identical to the build and decodes with no console error when not interrupted.

Notes: scripted (non-browser) clients get a 200 over plain `http://`; browsers upgrade because `.dev` is on
the HTTPS-only preload list. No HSTS header was added. These are emulations and desktop engines — **not**
real devices; the exit criterion stays open until the owner completes §9.

## 12. Owner approval and real-device result (2026-12-04)

The owner reports having completed manual testing of the testing release
(https://shaadimitra.shaadi-mitra.workers.dev, code commit `c8e1647`) on a **real Android phone and a real
iPhone**, states that the Phase 4 real-device exit criterion is satisfied, and **explicitly approves Phase 4**.

This result is the owner's own testing: device models, OS and browser versions and a per-step log were not
recorded here, and nothing in it was reproduced by automation. Statements in §10–§11 that the criterion was
open describe the state before this test.

Still open and unchanged by this approval: the Phase 3 browser-test gap (§5) and the limitations in §8.
Phase 5 has not been started; Phase 10 is not complete.

**Test correction made at approval time.** The pre-commit unit run on 2026-12-04 failed one test (264 of 265):
two startup tests in `tests/unit/draftExpiry.test.ts` stamped the saved draft with the *real* clock but compared
it with fixed dates around 2026-12-02, so they only passed near the day they were written — contrary to §1's
"controlled timestamps". Both now pin the clock and assert the saved stamp. Test-only change (no application code,
no assertion removed); afterwards typecheck and build were clean and 265/265 unit tests passed in three runs.
The browser suites were not re-run for this documentation/test-only commit.
