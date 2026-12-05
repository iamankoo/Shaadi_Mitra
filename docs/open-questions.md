# Phase 3 questions (Phase 3 closed 2026-12-05)

| # | Question | What was done / proposed default |
|---|---|---|
| Q-P3-1 | **Visual baselines.** Phases.md compares against "approved baselines". | **Resolved 2026-12-05: the owner approved the eight corrected comparisons** (`phase-3-evidence/side-by-side/closure-2/`) and their baselines. |
| Q-P3-2 | **(Resolved 2026-12-04: run, targets met — phase-3-report.md §1.)** **Lighthouse ≥ 95.** Running it needs a one-off `npx lighthouse` download (not a project dependency); that action was not permitted in this session. | Owner runs `npx lighthouse http://localhost:4173/ --preset=…` once (or allows it), or accepts the substitute measurements (LCP/CLS under emulated slow 4G) until Phase 9. |
| Q-P3-3 | **Template badge "Most Popular" (Royal Maroon).** The mockup's badge claims popularity that a new product cannot back up. | Replaced by a descriptive badge: "Floral Border" / "फूलों वाला बॉर्डर". Names (D19) unchanged. Restore the mockup wording if preferred. |
| Q-P3-4 | **Help content.** Phase 0 Q3 makes Features/Help homepage sections; Phase 9 lists Help/FAQ content. | A short 5-question Help section was added now so the Help link is never dead; Phase 9 can extend it. |
| Q-P3-5 | **Splash flow.** The mockups show one "Get Started" button, but the first visit must also choose a language (locked requirement 1). | "Get Started · Choose your language" above two buttons, हिन्दी and English, each of which saves the choice and continues. The browser's language is highlighted. |
| Q-P3-6 | **Hero photo resolution.** The only couple photo is the 427 × 420 crop from the mobile mockup; it looks slightly soft on high-density screens at desktop size. | Acceptable for now; supply a higher-resolution photo (same subject, owner's rights) to replace `hero-couple.webp` without code changes. |

---

# Phase 2 questions — all resolved (owner review, 2026-11-30)

Raised by the Phase 2 PDF validation ([phase-2-pdf-report.md](phase-2-pdf-report.md)).

| # | Question | Owner decision |
|---|---|---|
| D22 (Q-P2-1) | Print option wording — Hindi copy/search depends on the PDF viewer. | Keep the label **"Print / Save as PDF"**. Description: *"Best for selectable English text. Hindi text selection and copying may vary depending on your PDF viewer."* Never promise searchable Hindi. ✅ applied (Hindi UI: equivalent translation). |
| D23 (Q-P2-2) | Renderer. | Remove the failed `foreignObject` implementation; Canvas 2D is the primary image renderer. ✅ applied. |
| D24 (Q-P2-3) | Searchable primary download (invisible text layer). | **Approved for Phase 8 prototyping.** Visual appearance must not change; Hindi + English must be searchable and selectable; test coordinates, reading order, conjuncts, matras, reph and nukta. Not promised until it passes. |
| D25 (Q-P2-4) | JPEG print copies. | Approved: high-quality JPEG copies for the print pipeline; all original PNG and WebP assets preserved; sizes and quality compared. ✅ applied (q90, 4:4:4; report §5). |
| D26 (Q-P2-5) | Untested environments. | Deferred to Phase 8 as release-validation requirements: real Android, real iPhone, real Safari, physical A4 printing (report §8). **Safety rule:** never use global keyboard injection or personal browser sessions for PDF testing — isolated browser profiles and programmatic PDF inspection only. |

---

# Phase 0 questions — all resolved

Phase 0 audit questions and the owner's decisions. **All questions are closed.** Items that the
owner did not answer individually were closed on 2026-11-30 by adopting the default proposed in
the audit (marked *default adopted*). New questions that arise later go in a new section.

# Phase 5 — owner decisions (review of all 32 visual combinations, 2026-12-04)

The corrections for Q-P5-4 and Q-P5-5 are implemented and **await the owner's review**; Phase 5 is not
yet approved.

| # | Question | Owner's direction | Status |
|---|---|---|---|
| Q-P5-1 | Visual matrix | Retain all 32 combinations as the full visual test matrix. | decided — unchanged |
| Q-P5-2 | Minimal-data layout | Keep content top-aligned; do not centre or enlarge to fill space. | decided — unchanged |
| Q-P5-3 | Design properties | Current colours, margins, title sizes and photo placement approved. | **approved** |
| Q-P5-4 | Overflow | Never silently clip or hide entered information. | ✅ implemented and closed with Phase 5 (2026-12-05); saved drafts are no longer shortened on load |
| Q-P5-5 | Preset translations | Standard presets follow the biodata language; custom "Other" text preserved exactly. | ✅ translation approved; old ambiguous values print as stored; closed with Phase 5 (2026-12-05) |
| Q-P5-6 | Page language | Follows the Biodata Language selection; the header switch never changes a filled biodata. | decided — was already the behaviour; now covered by tests |

---

# Phase 3 closure (2026-12-05) — **closed by the owner**

| # | Question | Decision |
|---|---|---|
| Q-P3-1 | Visual sign-off | **Approved:** all eight corrected comparisons. |
| Q-P3-7 | Is one passing Lighthouse set enough? | **Accepted** as the closure criterion; the weaker earlier sets stay on record ([phase-3-lighthouse-report.md](phase-3-lighthouse-report.md)). Worth re-measuring on the deployed site later (Phase 9). |
| Q-P3-8 | Rare homepage badge shift (CLS ≤ 0.0011 in some slow runs) | Left as is; closed with the phase. |

---

# Phase 4 decisions — **approved by the owner (2026-12-02)**

The defaults below were proposed during Phase 4 and approved unchanged. Q-P4-9 was closed on 2026-12-04 after
the owner tested the deployment on real devices and approved Phase 4.

| # | Question | Decision (approved) |
|---|---|---|
| Q-P4-1 | **Minimum / maximum age** is not defined anywhere in the earlier decisions ("too young" only appears in the Phase 4 test list). | Date of birth must give an age of **18–100**. 18 is the lowest legal marriage age in India (women) and avoids a gender-dependent rule. Both limits are constants in `src/state/formValidation.ts`. **Approved.** |
| Q-P4-2 | **Which fields are required?** | Required — Personal: name, gender, date of birth, religion, height (feet), education, contact number. Family: father's name, mother's name, address. Optional — complexion, occupation, inches, father's/mother's occupation, sisters, brothers, family contact (each is still checked when filled). Empty optional fields will simply be hidden on the biodata (Phase 5). **Approved (as implemented).** |
| Q-P4-3 | **Seven-day draft expiry** (explicit in the original Phase 4 requirements). Investigation: it was **not** implemented, documented or planned anywhere (code, Phases.md, architecture.md, README.md, local notes, git history). | **Implemented in review.** A saved draft not changed for more than 7 days is erased when the app next starts (exactly 7 days is kept); measured from the document's own `updatedAt`, so every edit restarts the 7 days and merely opening it does not. The draft's photo is erased with it, the user sees a notice (EN/HI), and nothing is reported as saved. Data from a newer app version is never touched; a missing/invalid/future date is kept (when in doubt, keep). Code: `src/storage/local.ts` (`DRAFT_MAX_AGE_DAYS`, `isDraftExpired`, `loadDocument(…, now)`), `store.ts`; tests: `tests/unit/draftExpiry.test.ts`, `form.spec.ts`. What counts as an edit: any change that re-stamps the document (a field, the chosen design, the biodata language, later customization). **Approved: "expires after seven days without a meaningful edit"; behaviour unchanged.** |
| Q-P4-4 | **What does the last "Finish" do before the preview exists (Phase 5)?** | It validates step 2 and shows a "Your details are complete" panel (everything is saved; preview and PDF come in an upcoming update). No fake preview. **Approved.** |
| Q-P4-5 | **Preset religion / complexion values.** Values print exactly as entered (D4). | The stored value is the label that was picked (in the UI language at that moment) or the text typed under "Other". A preset is recognised in either language, so switching the UI language keeps the option selected without rewriting the value. **Approved.** |
| Q-P4-6 | **Phone numbers.** | Exactly 10 digits, optional `+91` (spaces/hyphens and Devanagari digits tolerated; the typed text is stored unchanged). The first digit is **not** restricted to 6–9 so that the (optional) family contact may be a landline. **Approved: ten digits, optional +91, no first-digit restriction.** |
| Q-P4-7 | **Sibling counts.** The Phase 1 placeholder "e.g. 2 (1 married)" implied free text. | Counts are whole numbers 0–20 (digits only; a Hindi keyboard's ०–९ is converted). "Married/unmarried" details are not part of the locked field list (D3). **Approved: whole numbers 0–20.** |
| Q-P4-8 | **Photo slot.** | Any image file up to 15 MB is accepted and stored in IndexedDB; no crop/zoom/reposition (Phase 6). **Approved: optional photo, maximum 15 MB.** |
| Q-P4-9 | **Real-device exit criterion.** "Data survives app switch / reload on a real Android and iPhone." | Could not be proven from the development machine; checklists are in `docs/phase-4-report.md` §9. **Status: PASSED** — the owner completed manual testing on a real Android phone and a real iPhone and approved Phase 4 (2026-12-04). |

---

## Owner decisions

| # | Decision |
|---|---|
| D1 | Remove Login / Sign Up and the light/dark theme toggle completely. |
| D2 | Keep a Hindi / English language switch. |
| D3 | Do not add Gotra, Birth Time or any other predefined fields beyond the locked list. |
| D4 | Hindi PDFs translate labels and headings; user-entered information is preserved exactly as typed. |
| D5 | Full customization = inline text editing, font size, font style, text colour, spacing, alignment, field visibility, section ordering where practical, photo positioning and resizing, template switching, and restoring the original design. |
| D6 | Preserve all four original templates as separate designs. Do not invent a Classic template. |
| D7 | Phase 2 compares browser-native printing and image-based PDF generation. Prioritize searchable/selectable Hindi and English text if its rendering quality is reliable. |
| D8 | Keep all personal data browser-local. |
| D19 | Template names: 1 Shubh Aarambh, 2 Royal Maroon, 3 Royal Dark Plain, 4 Royal Dark Traditional (Hindi names below). |
| D20 | Two PDF options: **primary "Download PDF"** with the exact filename `<username>_BIO-DATA_ARIL-Labs.pdf`; **secondary "Print / Save as PDF"**, prioritizing selectable/searchable text where Hindi rendering is reliable. Exact filenames are **not** promised for browser printing. |
| D21 | **Fully responsive, mobile-first**, from 320px phones to 1920px+ desktops, in Hindi and English: no horizontal overflow or clipped content, responsive typography/spacing/navigation, touch-friendly controls, correct template proportions, usable preview and photo editor on every device, no distorted images or overlapping components. Responsive testing is part of **every** phase, and no phase is complete until its responsive checks pass. |

### Template names (D19)

| Template | Source asset | English | Hindi |
|---|---|---|---|
| template-1 | `template 1.png` | Shubh Aarambh | शुभ आरंभ |
| template-2 | `template 2.png` | Royal Maroon | रॉयल मरून |
| template-3 | `template 3.png` | Royal Dark Plain | रॉयल डार्क सादा |
| template-4 | `template 4.png` | Royal Dark Traditional | रॉयल डार्क पारंपरिक |

---

## Resolved questions

1. **Login / Sign Up and account icon in the mockups** — removed; the header slot holds the
   Hindi / English switch (D1, D2).
2. **Light/dark theme toggle** — removed; single light theme (D1).
3. **"Features" and "Help" nav items** — *default adopted:* sections on the homepage (features
   strip + short FAQ), not separate pages.
4. **Maroon "Classic" template has no asset** — no Classic template; four original designs (D6).
5. **Hindi invocation baked into templates 1 and 4** — *default adopted:* kept as designed (D6),
   including on English biodatas.
6. **Template resolution (~128 DPI at A4)** — *default adopted:* derived copies are upscaled to
   print size with light sharpening; originals untouched. Higher-resolution or SVG artwork can
   replace them later without code changes.
7. **Aspect ratio 0.7155 vs. A4 0.7071** — *default adopted:* scale to A4 height, crop the few
   extra pixels evenly from the sides of the derived copy (border stays intact).
8. **Template names differ by language** — resolved by D19.
9. **Logo** — *default adopted:* cropped from the splash PNGs.
10. **Hero couple photo** — *default adopted:* cropped from the homepage PNGs. Commercial usage
    rights of this owner-supplied image remain the owner's responsibility.
11. **Decorative elements** — *default adopted:* dividers rebuilt in CSS/SVG; other ornaments
    cropped from the mockups.
12. **Mockup fonts** — *default adopted:* closest open-licence fonts listed in `techstack.md`.
13. **Customization scope** — D5. User-added custom fields are not in scope.
14. **Hindi PDF content** — D4.
15. **Extra biodata fields** — none (D3).
16. **Gender options** — *default adopted:* Male / Female.
17. **Production domain** — *default adopted:* Cloudflare-provided `*.workers.dev` URL until the
    owner supplies a custom domain (needed only in Phase 10).
18. **ARIL Labs credit on the PDF** — *default adopted:* none on the PDF; credit in the filename
    and the site footer.
19. **Names for the two navy templates** — D19.
20. **Filename vs. browser printing** — D20.
