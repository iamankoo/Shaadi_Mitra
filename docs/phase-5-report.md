# Phase 5 — Templates & live preview: report

_Built 2026-12-04; owner review corrections (§11) applied the same day. **Phase 5 is COMPLETE
(closed by the owner, 2026-12-05; §13).** Statements below about pending approval are history. Where earlier sections differ from §11 or §12, the later section is current (§12 replaces
§11.3)._

## 1. What was built

`#/create` (and `#/create/family`) is now the biodata builder: design picker and biodata language on
top; below, the Phase 4 two-step form and a live A4 preview — side by side from 1024 px, as **Form /
Preview** tabs below. No new route, data model, storage layer or dependency.

## 2. Template registry (`src/templates/`)

One file per original design; `registry.ts` lists exactly these four. Names come from the dictionaries
(D19). All geometry is in millimetres on a 210 × 297 mm page.

| id · source | Name EN / HI | Tone | Painted header | Safe area (top/right/bottom/left) | Title | Photo slot |
|---|---|---|---|---|---|---|
| template-1 · `template 1.png` | Shubh Aarambh / शुभ आरंभ | light | to 40.7 mm | 45 / 24 / 34 / 24 | 23 pt | 36 × 46 mm |
| template-2 · `template 2.png` | Royal Maroon / रॉयल मरून | light | — | 24 / 23 / 26 / 23 | 28 pt | 38 × 48 mm |
| template-3 · `template 3.png` | Royal Dark Plain / रॉयल डार्क सादा | dark | — | 25 / 24 / 30 / 24 | 28 pt | 38 × 48 mm |
| template-4 · `template 4.png` | Royal Dark Traditional / रॉयल डार्क पारंपरिक | dark | to 47.3 mm | 51 / 24 / 30 / 24 | 23 pt | 36 × 46 mm |

Artwork: the existing derived copies in `public/images/templates/` (originals untouched, nothing
regenerated). Safe areas were measured on those images; a unit test asserts that **no border,
corner-ornament or header ink lies inside any safe area**, and that every text colour has ≥ 4.5 : 1
contrast with its page colour.

## 3. A4 page and preview architecture

- `BiodataPage` renders the artwork as an image layer and every heading, label and value as live HTML
  text, in absolute units, using the local fonts. It never reflows; `PreviewPane` only applies a
  uniform CSS transform (width on phones; width and height in the sticky desktop column; never > 1:1).
- `content.ts` decides what is printed: all 18 locked fields (incl. derived age) in Personal / Family /
  Contact sections; empty fields and empty sections are omitted. Headings, labels, gender, age and
  height units follow the **biodata language**; typed and picked values are printed unchanged, with
  line breaks.
- Page headings are not app headings (no extra `h1`/`h2`).
- Photo: read from IndexedDB into an object URL; omitted when absent; if it cannot be read or decoded
  the page is shown without it and the app says so. No crop/zoom/move controls (Phase 6).

## 4. Live synchronisation, templates and persistence

- The form and the preview read the same `BiodataDocument` signal. Tests change a control and read the
  page in the **next animation frame**: name, education, religion, height, date of birth → age, phone,
  emptied field, father's name, sisters, family contact, address, biodata language and design. Photo
  changes are asynchronous (IndexedDB) and are tested for appear / replace / remove.
- Switching design only sets `templateId` (autosaved as before); data, saved draft and printed values
  are identical across all four, and the choice survives reload.
- As before Phase 5, the header's interface language does not change the biodata language once data
  has been entered; the biodata language buttons do.

## 5. Overflow

Normal 11 pt → steps 0.95 / 0.9 / 0.85 / 0.8 (8.8 pt, the floor) measured in unscaled layout pixels,
re-run on every change and when fonts load. If it still does not fit: the page is cut at the safe area
(never over the artwork), the app shows **Content too long / सामग्री बहुत लंबी है** with the names of
the entries not fully shown, the phone Preview tab gets a flag, and nothing is deleted from the form
or the document. No second page. Realistic "every field long" data fits all four designs in both
languages without overflow.

## 6. Desktop and mobile behaviour

≥ 1024 px: form left, preview right (sticky). < 1024 px: tabs (arrow keys supported, ≥ 44 px); both
panels stay mounted, so step, typed values, error state and scroll position survive switching, and
overflow is detected while typing. The phone preview is the whole page, scrollable, with no sideways
scrolling. Design picker: four radio cards (2 per row below 360 px).

## 7. Defects found and fixed

| Defect | Origin | Fix |
|---|---|---|
| Replacing a photo kept showing the old thumbnail (and would have in the preview) | Phase 4 | `photoVersion` signal + shared `usePhotoUrl` hook; unit + browser test |
| New page classes `.bp` collided with the Phase 2 spike page and clipped the Contact section from native print in the lab build (4 PDF tests failed) | Phase 5, caught by the PDF regression | the new page uses its own `bio` namespace; 32 new baselines compared unchanged; PDF suite 47 passed |

## 8. Test results (this machine)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run build` | clean; JS 37.38 KB gzip (Phase 4: 33.38), CSS 8.91 KB |
| `npx vitest run` | **295 passed** (265 → +30: `templates.test.ts`, `preview.test.ts`) |
| `preview.spec.ts` (19) | desktop 19 · Pixel 7 emu 19 · WebKit 19 · Firefox 19 · iPhone 15 emu 19 |
| `preview-visual.spec.ts` | 32 baselines created and compared (desktop Chromium) |
| `responsive.spec.ts` | **25 passed**: 12 viewports (incl. 320/375/412/768/1024/1366/1440/1920) × EN/HI, now including the builder preview and the "too long" state (A4 ratio, no reflow, tabs only < 1024) |
| Chromium desktop + Pixel 7, all non-responsive suites (preview, preview-visual, form, site, foundation, petals, visual) | 208 passed, 44 skipped by design |
| `form.spec.ts` / `site.spec.ts` on WebKit, Firefox, iPhone 15 emu | all passed (WebKit run with preview: 66 + 1 skipped; Firefox form 31 + 1; iPhone form + site 45 + 3) — run before the class rename, which touches only the preview page |
| PDF suite (Chromium, Firefox, WebKit, Pixel 7, iPhone 15 emu) | 47 passed, 18 skipped by design |
| Existing 8 Phase 3 visual baselines | compared, **unchanged, not regenerated** |

Browser runs used one worker (`PW_LITE=1` where possible). Chrome/Edge channel PDF projects were not
run. **No real device or Safari was used** for Phase 5.

Privacy: no new network API, dependency, backend or external font; a browser test uploads a photo,
types data and switches designs and asserts that nothing leaves the origin and no value appears in
any request. The 12 original PNGs and `public/` assets are unchanged.

## 9. Visual approval (yours)

1. Run `node scripts/phase-5-contact-sheet.mjs` (already run), then open
   `phase-5-evidence/approval-16.png` — the **16 scenarios to approve**: each template × EN/HI ×
   (minimal data without photo · maximal data with photo). `phase-5-evidence/extra-16.png` has the
   other 16 combinations.
2. Full-size baselines: `tests/e2e/preview-visual.spec.ts-snapshots/approval-*.png` (480 px wide).
3. App screenshots at 320 and 1920 px, EN/HI, including "too long": `phase-5-evidence/screens/`.
4. To try it live: `npm run dev`, open Create Biodata, fill in, switch designs; for a real phone use
   `npm run dev -- --host` on the same network.
5. Answer Q-P5-1…6 in [open-questions.md](open-questions.md). Reply "approved" or list changes per
   scenario (e.g. "template-4 · HI · maximal: title too small").

The Phase 3 visual sign-off was a separate item (since approved).

## 10. Known limitations

- Sparse biodatas are top-aligned and leave the lower page empty (Q-P5-2).
- Template artwork is the ~128 DPI source upscaled (slightly soft when zoomed), unchanged since Phase 1.
- The preview is small on 320 px phones (about 288 px wide); text is read by zooming.
- On desktop the sticky preview starts below the design cards, so one scroll is needed to see it whole.
- No photo cropping (Phase 6), in-preview editing or styling (Phase 7), or PDF export of this page
  (Phase 8; the dev-only lab still uses its Phase 2 page).
- The baselines are Windows Chromium renders; other platforms rasterise text differently.
- `tests/e2e/preview-visual.spec.ts-snapshots/` adds about 7 MB of PNGs to the repository if committed.

## 11. Owner review and corrections (2026-12-04)

### 11.1 Decisions
| | Decision |
|---|---|
| Q-P5-1 | Keep all 32 combinations as the full visual matrix. |
| Q-P5-2 | Keep content top-aligned; no centring or enlarging. |
| Q-P5-3 | Colours, margins, title sizes, photo placement **approved**. |
| Q-P5-4 | Change: never silently clip or hide entered information. |
| Q-P5-5 | Change: translate standard religion/complexion presets into the biodata language; keep "Other" text exact. |
| Q-P5-6 | Page language follows the Biodata Language; the header switch must not change a filled biodata. |

Templates, artwork, names, geometry, palettes, layout, breakpoints and assets are unchanged; the 32
baselines compare unchanged (none regenerated).

### 11.2 Q-P5-4 — overflow
- Unchanged: 11 pt, stepping down to no less than 8.8 pt; the A4 page and its safe area.
- If it still does not fit, the warning (outside the page) names **every affected field** with its label in
  the interface language and shows **its complete value** (line breaks kept, nothing shortened, no
  collapsing). Predefined values appear as printed (biodata language). Stored data is never modified.
- The page itself still ends at the safe area — a single fixed A4 page cannot show it all; it is never
  silent, and nothing is out of reach.
- Desktop: while overflowing, the preview column scrolls on its own so the warning stays in view next to
  the form, including at the very end of the page, and the whole page stays reachable. Phones: warning at
  the top of the Preview tab, flag on the tab. It disappears as soon as the content fits.
- Found and fixed during review: the first version of the scrolling column slid its heading under the
  header at the bottom of the form; the test was tightened to require the heading below the header.

### 11.3 Q-P5-5 — preset translation
- Storage is still the picked label or the typed text (no ids, **no schema version change**). Two optional
  markers, `religionIsCustom` / `complexionIsCustom`, record "typed under Other", so a typed word that
  equals a preset is not translated; the "Other" choice also survives reload now.
- `displayChoice()` prints a picked preset (recognised from its exact English or Hindi label) in the biodata
  language; everything else exactly. The option lists are unchanged (7 religions, 5 complexions).
- Older drafts have no marker: an exact preset label counts as the preset (as the form already treated it);
  anything else, including different capitals or spacing, is custom text. One unavoidable case: in a draft
  saved before this change, a word typed under "Other" that exactly equals a preset label is now treated
  as that preset.
- Q-P5-6 needed no code change; it is now tested.
- Two earlier assertions that expected a preset to print untranslated (one unit, one browser) were changed
  to the new rule; assertions about typed text are unchanged.

### 11.4 Tests on the final code
| Check | Result |
|---|---|
| `npm run typecheck` · `npm run build` | clean · JS 37.73 KB gzip, CSS 9.02 KB |
| `npm test` | **325 passed**, 0 failed (14 files; +30 in `presets.test.ts`) |

| Browser project | `preview.spec` (31) | `form.spec` (32) | Phase 3 specs | PDF suite |
|---|---|---|---|---|
| Chromium desktop | 31 passed | 32 passed | 46 passed | 13 passed |
| Chromium, Pixel 7 emu | 31 passed | 30 passed, 2 skipped | 36 passed, 10 skipped | 8 passed, 5 skipped |
| Firefox | 31 passed | 31 passed, 1 skipped | 26 passed | 9 passed, 4 skipped |
| WebKit | 31 passed | 31 passed, 1 skipped | 26 passed | 9 passed, 4 skipped |
| iPhone 15 emu | 31 passed | 30 passed, 2 skipped | 25 passed, 1 skipped | 8 passed, 5 skipped |

`preview-visual.spec`: 32 passed (compared, not regenerated). `responsive.spec`: 25 passed (12 viewports
incl. 320/375/412/768/1024/1366/1440/1920 × EN/HI, incl. preview and "too long"). No failures remain.
Skips are the configured ones (viewport-setting or desktop-only tests; native print only on desktop
Chromium). Chrome/Edge channel PDF projects and real devices/Safari were not run.

### 11.5 Evidence (local, git-ignored)
- `phase-5-evidence/review/overflow-desktop-{en,hi}.png`, `…-column-scrolled.png`, `overflow-phone-{en,hi}.png`
- `phase-5-evidence/review/preset-translation.png` — same stored values on English and Hindi biodatas, and
  "Other" text unchanged.
- `phase-5-evidence/approval-16.png`, `extra-16.png` — still current (baselines unchanged).

### 11.6 Remaining limitations
The page cannot display more than one A4 sheet holds; the overflow list is long when entries are long; a
partly visible line can be cut at the bottom of the page in the overflow state; PDF export of this page is
Phase 8 and must decide how to treat overflow then.

## 12. Legacy preset compatibility and overflow evidence (current state)

The owner approved the preset-translation behaviour shown in `preset-translation.png`.

### 12.1 Investigation
Checked the schema, validation, migrations and git history. The only released version that saved
religion/complexion is Phase 4 (commit `5b7c19d`, the testing release; earlier phases had no form).
There, picking a preset stored exactly its label in the interface language, typing under "Other" stored
the typed text, the Other/preset mode lived only in component memory, `SCHEMA_VERSION` was 1 and there
are no migrations. **Conclusion: a saved value that exactly equals a preset label cannot be classified —
picked and typed values are byte-identical.** The previous round (§11.3, never released) treated them
as presets and translated them; that is replaced.

### 12.2 Behaviour
| Saved value | Printed | In the form |
|---|---|---|
| New pick from the list (`religionChoice` / `complexionChoice` = `preset`) | in the biodata language (approved behaviour) | that option |
| New "Other" text (`custom`) | exactly as typed | "Other" + text |
| Old draft, text **equal to a preset label** (ambiguous) | **exactly as stored, never translated** | "Other" + text, with a note: choose "…" from the list to have it printed in the biodata language |
| Old draft, any other text (incl. different capitals or spacing) | exactly as stored | "Other" + text |

Nothing is rewritten on load, on reload or on language changes. Choosing the option from the list or
typing in the box records the choice. The two optional markers replace §11.3's booleans (which never
shipped); no schema version change and no migration. **Consequence to accept:** a Phase 4 user who
picked a preset keeps seeing it as stored (e.g. "Hindu" on a Hindi biodata) until they pick it again;
the form says so.

### 12.3 Overflow verification
Behaviour unchanged. Evidence: `phase-5-evidence/review/overflow-evidence-en.png` and `…-hi.png`
(captioned with measurements): three entries cut at 8.8 pt (Mother's occupation, Contact number,
Address), each complete in the warning and identical to the stored value; warning above the page, below
the preview heading, beside the form; no sideways scroll; page ratio 0.7071 = A4, layout 794 × 1123 px.
Through the form only the multi-line Address can overflow this far; the second long entry in the
evidence comes from a saved draft. Browser tests now also assert no overlap with the preview heading or
form and the unchanged page size, in addition to single and multiple fields, fit after reduction,
overflow at 8.8 pt, disappearance when it fits, and unchanged values after reload.

**Limitation (older than this phase):** loading a draft trims text fields longer than 500 characters
(address 1000). The form's own limits are lower, so typed data is never affected; only hand-edited
storage could be.

### 12.4 Tests on the final code
`npm run typecheck`, `npm run build` (JS 38.33 KB gzip) clean; `npm test` **337 passed** (14 files).

| Project | preview + form specs | PDF suite |
|---|---|---|
| Chromium desktop | 97 passed (incl. the 32 page baselines, unchanged) | 13 passed |
| Pixel 7 emu | 63 passed, 2 skipped | 8 passed, 5 skipped |
| WebKit | 64 passed, 1 skipped | 9 passed, 4 skipped |
| Firefox | 64 passed, 1 skipped | 9 passed, 4 skipped |
| iPhone 15 emu | 63 passed, 2 skipped | 8 passed, 5 skipped |

`responsive.spec.ts` 25 passed. These preview/form and PDF runs preceded a last homepage-only CSS fix;
the Phase 3 suites and the responsive matrix were re-run after it. Real devices, real Safari and the
Chrome/Edge PDF channels were not run.

## 13. Closure — **Phase 5 COMPLETE** (2026-12-05)

The owner authorised final closure, which covers the visual baselines and the §12 behaviour.

### 13.1 Oversized saved drafts (replaces the limitation in §12.3)
**Cause:** loading cut text to 500 characters (address 1000, phone numbers 30, custom labels 120), and
the next autosave wrote the shortened copy back. **Fix** (`src/state/validate.ts`): loading never
shortens saved text. Typing is still limited by the form's inputs; an over-long saved value is shown
complete, can be shortened by the user, and the form asks them to before continuing. No schema change or
migration. **Not recoverable:** anything an older build had already cut and saved. Not changed: values of
the wrong type or invalid dates/choices still fall back to empty, unreadable data is still discarded, and
drafts still expire after seven days.

Tests: `tests/unit/oversizedDraft.test.ts` (load, autosaves, restart, preview and overflow values),
`schema.test.ts` ("never shortens saved text", replacing the old "caps very long text"), and a browser
test per language in `preview.spec.ts` (form, preview, overflow list, editing, reload).

### 13.2 Final test results (on the committed code)
`npm run typecheck` clean · `npm test` **340 passed** (15 files).

| Browser project | Passed | Skipped (by design) | Failed |
|---|---|---|---|
| Chromium desktop — preview, 32 page baselines, form | 99 | 0 | 0 |
| Chromium desktop — site, petals, foundation, 8 Phase 3 baselines | 52 | 0 | 0 |
| Chromium desktop — responsive matrix | 25 | 0 | 0 |
| Pixel 7 emulation — preview, form | 65 | 34 | 0 |
| Pixel 7 emulation — site, petals, foundation, visual, responsive | 42 | 35 | 0 |
| Firefox | 96 | 3 | 0 |
| WebKit | 96 | 3 | 0 |
| iPhone 15 emulation | 94 | 5 | 0 |

**Not run on the final code:** the PDF-spike suite (`pdf.spec.ts`) — the owner asked for no further
test runs. Its last run, earlier on 2026-12-05, was 47 passed, 18 skipped, 0 failed. Real devices and
real Safari were not tested for Phase 5.

### 13.3 Found in the live check and fixed
At 390 px the selected "Royal Dark Traditional" card split its last word ("Traditiona / l"). The design
cards on 360–479 px screens now use tighter spacing and slightly smaller names
(`src/features/form/editor.css`). Checked once in installed Chrome at 320, 360, 375, 390, 412 and 430 px,
English and Hindi, selecting each design: no split word, no sideways scrolling. The A4 page and its
baselines are not involved. The suites in §13.2 ran before this CSS-only change and were not repeated.
