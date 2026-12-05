# Phase 3 — closure report (2026-12-04)

_Prepares Phase 3 for owner sign-off. **Latest state: §8 (2026-12-05) — visual sign-off approved, Lighthouse re-run.** Statements below about a pending sign-off are history. Phase 3 closure awaits the owner's review.
Not committed, not deployed. **§7 (visual corrections, 2026-12-04/05) is the current state**; §1–§6
describe the build before those corrections._

**What was validated.** The current working tree (Phase 3 as since built upon by Phases 4 and 5), not the
original Phase 3 commit `d0bfe7f`. The original commit's browser suite was never run before it was
made; this report does not change that history — it validates the splash and homepage as they are now.
Earlier Phase 3 documents: [phase-3-lighthouse-report.md](phase-3-lighthouse-report.md),
[phase-3-floral-animation-report.md](phase-3-floral-animation-report.md).

## 1. Lighthouse (mobile) — target ≥ 95 performance and accessibility

Lighthouse **12.8.2** (already in the local npm cache; nothing downloaded, no dependency added),
installed Chrome 158 headless with a throwaway profile, production build served by `vite preview`
on :4173, default mobile preset (412 × 823, DPR 1.75, simulated throttling). Splash = first visit;
home = returning visitor with the language saved and the HTTP cache cleared. Three runs per page,
median shown.

| Page | Performance (3 runs) | Median | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed index |
|---|---|---|---|---|---|---|---|---|---|---|
| Splash EN | 99 · 99 · 99 | **99** | **100** | 100 | 100 | 1.22 s | 2.12 s | 0.000 | 0 ms | 1.30 s |
| Splash HI | 99 · 99 · 98 | **99** | **100** | 100 | 100 | 1.22 s | 2.20 s | 0.000 | 2 ms | 1.37 s |
| Home EN | 99 · 99 · 99 | **99** | **100** | 100 | 100 | 1.24 s | 2.08 s | 0.000 | 11 ms | 2.08 s |
| Home HI | 88 · 97 · 97 | **97** | **100** | 100 | 100 | 1.82 s | 2.35 s | 0.000 | 21 ms | 2.33 s |

The single 88 (Home HI, run 1) had the same FCP and files as the other runs; only LCP (3.47 s vs
2.35 s) and blocking time (140 ms vs 13–21 ms) spiked on this ~7 GB machine. No accessibility audit
scored below 1 on any run (Lighthouse's "manual check" items are not scored and were not assessed here).
Transfer: JavaScript 37.3 KB, CSS 9.4 KB, page total 431–558 KB. INP is not measured by a lab run.
The build includes the Phase 4 and 5 code.

Reports (local, git-ignored): `phase-3-evidence/lighthouse/closure/*.report.{html,json}`;
runner `closure-runner.cjs`, summary `summarize.cjs` beside it. Desktop was not re-run (target is mobile).

**Result: both targets met on all four pages (median).** No code change was needed.

## 2. Browser validation (splash and homepage)

Tests: `site.spec.ts` (splash, language choice and persistence, deep links, navigation, refresh and
back/forward, gallery, keyboard, Create entry, resume prompt, no foreign requests, no login/theme) and
`petals.spec.ts` (floral effect); on Chromium also `foundation.spec.ts` and the 8 visual baselines.

Added for gaps: keyboard-only language choice on the splash (EN and HI), resume prompt in Hindi, and the
floral spec on Firefox, WebKit and iPhone emulation (it had only run on Chromium).

| Project | Passed | Failed | Skipped (by design) |
|---|---|---|---|
| Chromium desktop (incl. foundation + 8 baselines) | 46 | 0 | 0 |
| Chromium, Pixel 7 emulation | 36 | 0 | 10 (viewport-setting specs run once on desktop) |
| Firefox desktop | 26 | 0 | 0 |
| WebKit desktop | 26 | 0 | 0 |
| WebKit, iPhone 15 emulation | 25 | 0 | 1 (keyboard card selection on touch layout) |

WebKit on Windows is not Safari, and emulation is not a device. The visual baselines exist only for
Chromium on Windows; they were **compared, not regenerated** (unchanged since `d0bfe7f`).

## 3. Responsive matrix

`responsive.spec.ts`: **25 passed, 0 failed** — 12 viewports (320, 360, 375, 390, 412, 414, 768, 1024,
1280, 1366, 1440, 1920 px; includes the eight agreed ones) × English and Hindi, over splash, homepage,
templates and all later screens. Configured for Chromium only.

## 4. Visual sign-off — **PENDING (owner)**

Eight comparisons, existing baseline beside the approved mockup:
`phase-3-evidence/side-by-side/closure/` — `splash-desktop-en.png`, `splash-desktop-hi.png`,
`splash-mobile-en.png`, `splash-mobile-hi.png`, `home-desktop-en.png`, `home-desktop-hi.png`,
`home-mobile-en.png`, `home-mobile-hi.png`. Desktop 1672 × 941 (mockups are the same size); mobile
baselines are 412 × 915, mobile mockups (941 × 1672, 897 × 1754) are scaled to 412 px wide without
distortion, so they appear shorter. Baselines are captured with reduced motion (no falling flowers).
All eight mockups and baselines exist. Regenerate with
`node phase-3-evidence/side-by-side/make-closure.cjs`.

### Differences found

**Deliberate, from recorded decisions**
- Login / Sign Up, account icon, theme toggle and the mobile menu button are replaced by the
  Hindi/English switch (D1, D2).
- The four real template artworks with their D19 names; no maroon "Classic" card (D6).
- Splash: "Get Started" became two language buttons with a short note (Q-P3-5, still open).
- The mockup's Hindi typo "सुंद्रर" is "सुंदर".

**Fidelity differences — your judgement**
- Splash desktop: logo, wordmark and text block are clearly smaller than in the mockup (roughly
  two thirds), leaving more empty background.
- Splash: the gold ribbons are thin curves, not the mockup's thick shaded ribbons; the ring divider is
  plainer; the English tagline is a serif italic and the Hindi one upright (mockup: sans italic).
- Home desktop: the hero is more spacious, so at 941 px the template cards are cut off and "Create
  Your Biodata Now" is below the fold (the mockup fits everything in one screen); the couple photo is
  smaller with a simpler arch and no light-bokeh backdrop; no decorative leaves/wave in the first view;
  an extra helper line appears under "Popular Templates".
- Home mobile: larger type and full-width stacked buttons (mockup: side by side), so the first screen
  ends at the "Popular Templates" heading instead of showing the gallery and call to action; the Hindi
  intro adds "(Marriage Biodata)".

**Defect found (not changed — needs your decision)**
- Home mobile, English, 412 px: the feature label **"Customizable" breaks mid-word** ("Customiza /
  ble"). It is in the baseline and the live page; the automated clipping check does not catch it because
  nothing is cut off. Suggested fix: slightly smaller feature titles (or tighter padding) below 430 px,
  then regenerate **only** the `home-mobile-en` baseline with that stated reason. I did not change it,
  so that you review exactly what has been waiting for approval.

## 5. Exit criteria

| Criterion | Status |
|---|---|
| Lighthouse ≥ 95 performance and accessibility (mobile) | ✅ medians 97–99 / 100 |
| Browser validation of splash and homepage (Chromium, Firefox, WebKit) | ✅ run 2026-12-04 on current code (§2) — not retroactive to the original commit |
| No horizontal scroll 320–1920 px, both languages | ✅ |
| **Owner sign-off on the eight comparisons (the roadmap's exit criterion)** | ⏳ **PENDING** |

## 6. Remaining limitations

- No real Safari and no new real-device test of the splash/homepage in this pass.
- Responsive matrix and visual baselines are Chromium-only.
- Lighthouse numbers are lab values from one Windows machine, against a local server (not Cloudflare).
- Hero photo source is still 427 px (Q-P3-6).

## 7. Visual corrections after the owner's review (current state)

### 7.1 Changes
**Homepage, desktop (≥ 1200 px):** compact hero with larger couple photo standing on the feature
strip; wider, lower feature strip; tighter gallery with template cards sized by window height;
"Create Your Biodata Now" moved directly under the gallery (Help follows it). At 1672 × 941 the four
designs and the button are now fully on the first screen.

**Homepage, phones (390–767 px):** smaller hero copy, buttons side by side, four features and four
designs in one row, compact cards and badges. At 412 × 915 the designs and button are above the tab
bar. **"Customizable" is no longer split:** columns are sized to their longest word and words are
never broken (feature titles 13 px, the other columns narrower); checked at 320–1672 px, EN and HI.

**Selection wording:** the gallery's instruction line, "Selected/Choose" labels and "Selected design"
sentence are now for screen readers only; the gold border and tick show the selection.

**Splash:** logo, wordmark, subtitle and text sized from the mockups (bounded by width and height);
letter-spaced subtitle; sans italic tagline; ring divider with stones and diamonds (also on the
homepage); broad shaded gold ribbons drawn in SVG (no new artwork); larger language buttons. The two
language buttons are unchanged in behaviour.

**One derived asset corrected:** `public/images/brand/wordmark-hi.webp` had the tops of "ी" and "ि"
(and the bottom of the heart flourish) cut off since Phase 1. Its crop box in
`scripts/optimize-assets.mjs` was extended (top 318→307, height 150→166) and the asset regenerated from
the same original mockup. All 12 original PNGs verified unchanged by checksum; no other asset changed.

### 7.2 Comparisons and baselines
- Eight new comparisons: `phase-3-evidence/side-by-side/closure-2/` (mockup beside the corrected
  build). The previous set (`closure/`) and the previous baselines (`previous-baselines/`) are kept.
- **All 8 Phase 3 baselines were regenerated** — every one of the eight screens changed visibly. No
  other baseline was touched (the 32 Phase 5 page baselines compare unchanged).

### 7.3 Remaining differences from the mockups
- Header: language switch instead of Login/Sign Up, theme toggle and (phones) menu/account (D1, D2).
- Template cards are A4-shaped with the real artwork and D19 names, not the mockup's squarer cards,
  "Classic" card or "Most Popular" badge (D6, Q-P3-3).
- Splash keeps two language buttons with their label and note instead of "Get Started" (Q-P3-5).
- Ribbons are a flat SVG approximation without the mockup's satin texture and 3-D shading.
- Type is Playfair Display / Poppins, close to but not identical with the mockup lettering; the Hindi
  tagline's italic is synthesised.
- The hero photo is the 427 px source (soft at desktop size) in a simpler pointed arch; no bottom wave.
- Phones: header is taller, the feature strip is taller than the mockup (text kept readable), badges
  wrap to two lines, and a privacy line under the button may be partly behind the tab bar at 412 × 915.

### 7.4 Defect found and fixed during this round
Moving the call to action under the gallery exposed the gallery's lazy-layout placeholder: the button
jumped after first paint (Lighthouse CLS 0.11–0.14). The gallery is no longer deferred; CLS is 0.000
again on every later run, and a browser test now guards it (Chromium).

### 7.5 Tests on the final code
| Suite | Chromium desktop | Pixel 7 emu | Firefox | WebKit | iPhone 15 emu |
|---|---|---|---|---|---|
| Phase 3 specs (site, petals; + foundation and 8 baselines on Chromium) | 52 passed | 42 passed, 10 skipped | 30 passed, 2 skipped | 30 passed, 2 skipped | 29 passed, 3 skipped |

`responsive.spec.ts`: **25 passed** (12 viewports incl. 320/375/412/768/1024/1366/1440/1920 × EN/HI,
Chromium). No failures. New tests: words never split (13 widths), designs and button on the first
screen at both mockup sizes, no layout shift (Chromium only — the others skip it because they do not
report layout shifts). Keyboard language choice, language persistence and navigation tests pass.
WebKit on Windows and emulation are not Safari or devices.

### 7.6 Lighthouse on the corrected build — **target not confirmed**
Lighthouse 12.8.2, same method, two full sets of 3 runs per page after the layout-shift fix
(`phase-3-evidence/lighthouse/closure-3/`, `closure-4/`). Accessibility, best practices and SEO were 100
and CLS 0.000 on every run. **Performance was erratic:** 60–99, medians 64–99 (first set) and 68–82
(second). The machine was heavily loaded: Lighthouse's own benchmark index ranged 1092–2499 (it was
about 2500–2700 during the passing runs in §1) with up to 2.9 s of unattributed blocking time. The only
runs of the second set with a benchmark index ≥ 2200 scored **92 (home EN), 94 (home HI) and 91
(splash HI)** — slightly under 95 — so a small real cost of the richer first screen cannot be ruled out.
**The ≥ 95 performance requirement is therefore not demonstrated for this build.** Re-run on an idle
machine (close other browsers):
`npm run build && npx vite preview --port 4173 --strictPort`, then
`node phase-3-evidence/lighthouse/closure-runner.cjs phase-3-evidence/lighthouse/recheck 3` and
`node phase-3-evidence/lighthouse/summarize.cjs phase-3-evidence/lighthouse/recheck`.

### 7.7 Exit status
| Criterion | Status |
|---|---|
| Lighthouse accessibility ≥ 95 (mobile) | ✅ 100 |
| Lighthouse performance ≥ 95 (mobile) | ⚠️ **not confirmed for the corrected build** (§7.6) |
| Browser and responsive validation | ✅ §7.5 |
| Owner sign-off on the eight comparisons | ⏳ **PENDING** |

## 8. Closure work after visual sign-off (current state)

**Visual sign-off: approved by the owner on 2026-12-05**, based on the eight comparisons in
`phase-3-evidence/side-by-side/closure-2/`.

### 8.1 Lighthouse ([full report](phase-3-lighthouse-report.md), part A)
| Page | Performance median (≥ 95) | Accessibility, every run (100) | LCP median (≤ 2.5 s) | CLS median (0.000) |
|---|---|---|---|---|
| Splash EN | 99 ✅ | 100 ✅ | 1.98 s ✅ | 0.000 ✅ |
| Splash HI | 97 ✅ | 100 ✅ | 2.35 s ✅ | 0.000 ✅ |
| Homepage EN | 99 ✅ | 100 ✅ | 2.20 s ✅ | 0.000 ✅ |
| Homepage HI | 97 ✅ | 100 ✅ | 2.35 s ✅ | 0.000 ✅ |

Caveat: an earlier set on the identical build had performance medians of 74–78 on this laptop, and the
two sets pooled are below 95 (Splash EN 86, Splash HI 90, Homepage EN 97.5, Homepage HI 87). LCP passed in both.

### 8.2 Changes made after the sign-off
Image loading priorities on the splash and homepage, and 240 px copies of the two corner ornaments for
small screens (derived from the same mockup crop; originals unchanged). No layout, colour or text change.
The comparison images were not regenerated; the eight baselines they use pass unchanged.

### 8.3 Final Phase 3 tests (on the final code)
`npm run typecheck` clean · `npm test` 337 passed · `npm run build` JS 38.43 KB gzip, CSS 9.84 KB gzip.

| Suite | Passed | Skipped (by design) | Failed |
|---|---|---|---|
| Chromium desktop: site, petals, foundation, **8 corrected baselines (all pass, none regenerated)** | 52 | 0 | 0 |
| Pixel 7 emulation (same files) | 42 | 10 | 0 |
| Firefox: site, petals | 30 | 2 | 0 |
| WebKit: site, petals | 30 | 2 | 0 |
| iPhone 15 emulation: site, petals | 29 | 3 | 0 |
| Responsive matrix, 12 viewports × EN/HI | 25 | 0 | 0 |

The baseline comparison allows up to 1 % differing pixels. The Phase 5 preview, form and PDF suites were
not re-run: these changes touch only the splash, the homepage and their images. Real devices and real
Safari were not tested.

### 8.4 Exit status
| Criterion | Status |
|---|---|
| Owner sign-off on the eight comparisons | ✅ approved 2026-12-05 |
| Lighthouse performance median ≥ 95, accessibility 100 (mobile) | ✅ in the final set; ⚠️ not reproducible on this machine (§8.1) |
| LCP median ≤ 2.5 s, CLS median 0.000 | ✅ in the final set |
| Browser, responsive and baseline tests | ✅ |
| Phase 3 closure | ⏳ **awaiting the owner's review** |

## 9. Closure — **Phase 3 COMPLETE** (2026-12-05)

The owner approved all eight corrected comparisons and **accepted the final passing Lighthouse set
(§8.1) as the Phase 3 closure criterion**. On record with that decision: earlier sets on the same build
scored lower, and pooling both sets of the identical build (6 runs per page) gives performance medians
below 95 on three pages. No failed result was removed. This section supersedes every earlier "pending"
statement in this report.
