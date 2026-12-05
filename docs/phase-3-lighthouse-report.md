# Phase 3 — Lighthouse report

_Current result: **2026-12-05, corrected build** (this part). Visual sign-off of the eight comparisons:
approved by the owner (2026-12-05). **The owner accepted the final set below as the Phase 3 closure
criterion (2026-12-05), with §D's reproducibility caveat. Phase 3 is complete.**_

## A. Result on the final build (set `final-6/`, 12 audits)

| Page | Performance median (≥ 95) | Accessibility, every run (100) | LCP median (≤ 2.5 s) | CLS median (0.000) |
|---|---|---|---|---|
| Splash EN | 99 ✅ | 100 ✅ | 1.98 s ✅ | 0.000 ✅ |
| Splash HI | 97 ✅ | 100 ✅ | 2.35 s ✅ | 0.000 ✅ |
| Homepage EN | 99 ✅ | 100 ✅ | 2.20 s ✅ | 0.000 ✅ |
| Homepage HI | 97 ✅ | 100 ✅ | 2.35 s ✅ | 0.000 ✅ |

**Read this with §D:** the same build, audited about an hour earlier on the same machine, had performance
medians of 74–78. The targets are met in the final set, but not reproducibly on this computer.

### Every run of the final set
| Page | Run | UTC | Perf | A11y | BP | SEO | FCP ms | LCP ms | CLS | TBT ms | benchmarkIndex |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Splash EN | 1 | 16:14 | 99 | 100 | 100 | 100 | 1075 | 1975 | 0.0000 | 7 | 2613 |
| Splash EN | 2 | 16:16 | 99 | 100 | 100 | 100 | 1106 | 2126 | 0.0000 | 0 | 2654 |
| Splash EN | 3 | 16:17 | 70 | 100 | 100 | 100 | 1132 | 1979 | 0.0000 | 2221 | 2423 |
| Splash HI | 1 | 16:15 | 97 | 100 | 100 | 100 | 1672 | 2347 | 0.0000 | 0 | 2697 |
| Splash HI | 2 | 16:16 | 97 | 100 | 100 | 100 | 1671 | 2346 | 0.0000 | 0 | 2622 |
| Splash HI | 3 | 16:17 | 94 | 100 | 100 | 100 | 1675 | 2350 | 0.0000 | 209 | 2552 |
| Homepage EN | 1 | 16:15 | 99 | 100 | 100 | 100 | 1221 | 2196 | 0.0000 | 10 | 2546 |
| Homepage EN | 2 | 16:16 | 97 | 100 | 100 | 100 | 1222 | 2508 | 0.0000 | 11 | 2657 |
| Homepage EN | 3 | 16:17 | 99 | 100 | 100 | 100 | 1239 | 2052 | 0.0000 | 17 | 2507 |
| Homepage HI | 1 | 16:15 | 97 | 100 | 100 | 100 | 1822 | 2347 | 0.0000 | 12 | 2656 |
| Homepage HI | 2 | 16:17 | 77 | 100 | 100 | 100 | 1833 | 2358 | 0.0000 | 819 | 2565 |
| Homepage HI | 3 | 16:18 | 97 | 100 | 100 | 100 | 1830 | 2355 | 0.0000 | 51 | 2014 |

## B. Method and environment
| | |
|---|---|
| Build / server | `npm run build`, served by `npx vite preview --port 4173 --strictPort` (production CSP) |
| Tool | Lighthouse **12.8.2** from the local npm cache (no download) |
| Browser | Installed Google Chrome 158.0.8127.108, headless, new throwaway profile per audit |
| Mobile settings | Lighthouse default: 412 × 823, DPR 1.75, simulated 150 ms RTT / 1.6 Mbps / 4× CPU; nothing disabled |
| Pages | Splash: `#/welcome`, first visit, Chrome language en-US / hi. Homepage: `#/`, saved language, HTTP cache cleared, `--disable-storage-reset` |
| Runs | 3 per page, pages interleaved; median per metric |
| Runner | `phase-3-evidence/lighthouse/closure-runner.cjs`, summary `summarize.cjs` |
| Machine | Laptop, AMD Ryzen 5 5500U, 7.5 GB RAM, Windows 11 (10.0.26300), Balanced power plan, on mains power, Node 24.14.0 |
| Load control | With the owner's permission the open Chrome window was closed normally (nothing force-killed). Chrome then exited; 7 windowless Edge background processes stayed. VS Code and Claude Code stayed open. Free memory about 1.2–1.8 GB (0.7 GB before closing). No other tests ran during audits |

Raw HTML and JSON reports of every set are kept locally in `phase-3-evidence/lighthouse/` (git-ignored).

## C. What was missed and how it was fixed
| Change | Why | Visual effect |
|---|---|---|
| `fetchpriority`: splash wordmark high, splash corner ornaments and leaves low | Splash EN LCP 3.0 s | none |
| `fetchpriority="low"` on homepage corner ornaments and template thumbnails | Homepage HI LCP 2.9 s | none |
| 240 px copies of the two corner ornaments, offered to small screens through `srcset` (`npm run assets`, same original crop; 12 originals verified by SHA-256; existing derived files unchanged) | Phones downloaded 330/365 px ornaments drawn about 112 px wide; homepage EN LCP 5 ms over | small screens get a lower-resolution copy of a faint decoration; the 8 baselines pass |

Tried and reverted: a high-priority hero preload (no clear gain); a Poppins 500 preload (cost Hindi
LCP, did not affect the shift); widening the template names on phones (it would have changed how the
third card's name wraps, so the approved design; not audited).

## D. All sets of this session — nothing discarded
| Set (raw reports in `phase-3-evidence/lighthouse/…`) | Build | Audits | Perf medians: splash EN / splash HI / home EN / home HI | LCP medians, s (same order) | Outcome |
|---|---|---|---|---|---|
| `final/` | Build exactly as visually approved, no changes | 12 | 94 / 97 / 99 / 97 | 3.03 / 2.35 / 2.05 / 2.35 | Splash EN missed: perf 94, LCP 3.03 s |
| `final-fix-trial/` | Splash loading priorities (1 trial run, splash EN) | 1 | 99 / – / – / – | 1.97 / – / – / – | 99, LCP 1.97 s |
| `final-2/` | + splash priorities | 12 | 99 / 97 / 98 / 94 | 1.97 / 2.34 / 2.42 / 2.88 | Homepage HI missed: perf 94, LCP 2.88 s |
| `final-3/` | + homepage priorities | 12 | 99 / 96 / 97 / 97 | 1.97 / 2.35 / 2.51 / 2.35 | Perf all ≥ 96; homepage EN LCP 2505 ms (5 ms over) |
| `trial-hero/` | + high-priority hero preload (1 run each) | 4 | 99 / 89 / 78 / 86 | 2.14 / 2.43 / 2.28 / 2.71 | No clear gain; **reverted** |
| `final-4/` | + phone-size corner ornaments (**same build as final-6**) | 12 | 74 / 74 / 78 / 77 | 2.14 / 2.35 / 2.12 / 2.35 | LCP all pass; **performance medians 74–78** (slow machine) |
| `final-5/` | + Poppins 500 preload | 12 | 98 / 98 / 98 / 96 | 2.05 / 2.28 / 2.31 / 2.50 | Homepage HI LCP 2503 ms; did not stop the badge shift; **reverted** |
| `final-6/` | **Final build** | 12 | 99 / 97 / 99 / 97 | 1.98 / 2.35 / 2.20 / 2.35 | All targets met |

**Variability.** Slow runs differ mainly in blocking time (0.8–3.3 s, attributed by Lighthouse to no
script) while LCP and FCP stay the same, as in the November sessions; Lighthouse's host-speed index was
also often lower, but not in every slow run. Pooling the two sets of the identical final build (6 runs per
page) gives performance medians of: Splash EN 86, Splash HI 90, Homepage EN 97.5, Homepage HI 87 — **below 95**. A confirmation on an idle or faster
machine (or on the deployed URL) is recommended before treating performance as settled.

**Layout shift.** All 12 runs of the final set measured exactly 0. In earlier sets some homepage runs
measured 0.0003–0.0011 (far under the 0.1 "good" limit), including two English runs of this same build.
For English I traced it: the first template name fits its column with 0.4 px to spare in Playfair
Display and wraps in the fallback font, so its badge moves when the font arrives late. The Hindi
occurrences were not traced. Removing the English one needs a visible change or another font preload
that costs LCP; left as is.

---

# Earlier report (2026-11-30, build before the visual corrections) — history

## 1. Criterion (Phases.md, Phase 3 → Test)

> Lighthouse ≥ 95 performance/accessibility on mobile.

Best Practices, SEO and desktop audits were also run and recorded at the owner's request.

## 2. Method

| | |
|---|---|
| Build / server | `npm run build` → `npm run preview -- --port 4173 --strictPort` (production bundle) |
| Tool | Lighthouse **12.8.2** via the one-off `npx -y lighthouse@12` (owner-approved download; not a project dependency) |
| Browser | Installed Google Chrome 158 (`HeadlessChrome/158.0.0.0`), started per audit with a **throwaway profile** (`--user-data-dir` in the temp folder, deleted afterwards) — never a personal profile |
| Settings | Lighthouse defaults, categories performance / accessibility / best-practices / SEO. **Mobile:** default preset — 412 × 823 emulation, simulated throttling (150 ms RTT, 1.6 Mbps, 4× CPU slowdown). **Desktop:** `--preset=desktop` — 1350 × 940, 40 ms RTT, 10 Mbps, no CPU slowdown. No audits disabled, no throttling changed. |
| Splash URLs | `http://localhost:4173/#/welcome` — genuine first visit: Lighthouse's normal storage reset; Chrome `--lang=en-US` / `--lang=hi` selects the splash language. |
| Homepage URLs | `http://localhost:4173/#/` — returning visitor: the saved language (`shaadi-mitra:prefs`) is written to localStorage through a short DevTools-protocol connection, the **HTTP cache is cleared** (cold load), the connection is closed, then Lighthouse runs with `--disable-storage-reset` so the saved language is kept (the only non-default flag; needed because the homepage requires a language choice). |
| Runs | 3 per configuration (Lighthouse's guidance for variance); the **median** by Performance score is reported. |
| Runner | `phase-3-evidence/lighthouse/runner-lhrun.cjs` (copied for reproducibility) |

## 3. Final results

Scores are listed per run (Performance / Accessibility / Best Practices / SEO).

| Page | Device | URL | Run 1 | Run 2 | Run 3 | **Perf median** | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|---|---|
| Splash EN | mobile | `/#/welcome` | 94/100/100/100 | 99/100/100/100 | 99/100/100/100 | **99** | 1.1 s | 2.0 s | 0 ms | 0 |
| Splash HI | mobile | `/#/welcome` | 94/100/100/100 | 99/100/100/100 | 94/100/100/100 | **94** ❌ | 1.2 s | 3.1 s | 20 ms | 0.001 |
| Homepage EN | mobile | `/#/` | 99/100/100/100 | 99/100/100/100 | 99/100/100/100 | **99** | 1.2 s | 2.0 s | 20 ms | 0 |
| Homepage HI | mobile | `/#/` | 97/100/100/100 | 97/100/100/100 | 66/100/100/100 † | **97** | 1.7 s | 2.3 s | 30 ms | 0 |
| Splash EN | desktop | `/#/welcome` | 100/100/100/100 | 100/100/100/100 | 100/100/100/100 | **100** | 0.3 s | 0.4 s | 0 ms | 0 |
| Splash HI | desktop | `/#/welcome` | 100/100/100/100 | 100/100/100/100 | 100/100/100/100 | **100** | 0.3 s | 0.7 s | 0 ms | 0 |
| Homepage EN | desktop | `/#/` | 100/100/100/100 | 100/100/100/100 | 100/100/100/100 | **100** | 0.3 s | 0.6 s | 0 ms | 0 |
| Homepage HI | desktop | `/#/` | 100/100/100/100 | 98/100/100/100 | 71/100/100/100 † | **98** | 0.4 s | 0.8 s | 110 ms | 0.005 |

† Run 3 of the Hindi homepage was completed in the validation session (§8), when the machine
was measurably slower (Lighthouse `benchmarkIndex` 1,633 / 1,120 vs ≈ 2,300 normally). These
runs are kept in the table and in the median; they are not discarded.

- **Accessibility, Best Practices and SEO: 100 in every one of the 27 runs** (24 matrix + 3
  validation).
- The Splash HI mobile row above is the original matrix (median 94). The owner-requested
  validation on a machine with more free memory (§8) gave **71 / 99 / 99 → median 99**;
  that is the deciding result.
- Core Web Vitals here are Lighthouse lab values (LCP, CLS; TBT as the lab proxy for INP).
  Field data (CrUX) does not exist for an unreleased site.
- In the first session the third Homepage HI runs did not run (Claude Code stopped the
  background tasks because the computer was critically low on memory); they were completed in
  the validation session (§8).

Raw reports (HTML + JSON, 27 audits): `phase-3-evidence/lighthouse/run1…run3/` and
`phase-3-evidence/lighthouse/splash-hi-fresh1…3/` (git-ignored).

## 4. Starting point (before fixes)

| Audit (mobile) | Perf | A11y | BP | SEO | Main issues |
|---|---|---|---|---|---|
| Splash EN | 99 | 100 | 96 | 92 | `/favicon.ico` 404 → console error; no `robots.txt` (SPA fallback served HTML) |
| Homepage HI | 76 | 100 | 100 | 100 | TBT 630 ms, LCP 3.0 s, FCP 2.1 s |

## 5. Causes found and fixes made

| # | Cause (how found) | Fix | Effect |
|---|---|---|---|
| 1 | Browser requested `/favicon.ico` → 404 console error (Best Practices audit) | `npm run assets` now derives `favicon-48.png` and `apple-touch-icon.png` from the existing logo mark (maroon tile); declared in `index.html` | BP 96 → 100 |
| 2 | No `robots.txt`; the dev/preview server's SPA fallback returned HTML (SEO audit) | `public/robots.txt` (`User-agent: *` / `Allow: /`) | SEO 92 → 100 |
| 3 | **Hindi page first laid out with English fonts.** `<html lang="en">` was only switched to `hi-IN` after the first render, so headings used the English display font (Playfair, no Devanagari), downloaded Playfair 700 + Noto Sans Devanagari 700 and laid everything out twice (found by listing loaded `document.fonts`). Also gave screen readers the wrong language briefly. | `main.tsx` sets `<html lang>` from the saved language before the first render | Removes 2 font downloads and a full re-layout; Homepage HI mobile ≈ 90 → 97 |
| 4 | **Slow system font fallback for Devanagari** during `font-display: swap`: a Chrome trace showed 628 ms (at 4× CPU) of text shaping in the first layout, done with system fallback fonts before the web fonts arrived. | Platform Devanagari fonts named after the web fonts in the UI stacks (`'Nirmala UI', 'Kohinoor Devanagari'`, `tokens.css`). Only used before the web fonts load; final rendering unchanged (visual baselines). The A4 biodata/PDF font stack is untouched. | Lower first-render CPU time (TBT-like, Hindi: 583–743 → 433–634 ms at 4× CPU) |
| 5 | LCP images (wordmark on the splash, hero photo on the homepage) and first-screen fonts were only discovered after the app script ran. | `<link rel="preload">` in `index.html` for files every visitor needs on the first screens: Poppins Latin 400/600/700, Poppins Devanagari 600 (the "हिन्दी" buttons, both languages), logo mark, both wordmarks (language unknown before the script runs — ≈ 25 KB used only by one language), hero photo (next screen after the splash) | LCP load delay 0; Splash EN mobile median 99 |
| 6 | Below-the-fold sections (Help, CTA, footer; gallery when off-screen) laid out and shaped in the first render. | `content-visibility: auto` with remembered intrinsic sizes; content stays in the DOM, accessibility tree and find-in-page. Before jumping to a section from the navigation, all sections render first (exact scroll position). | Smaller first layout; no visual change |

**Tried and rejected:**
- *Delaying the first render until critical fonts load (`document.fonts.load`, ≤ 800 ms):* removed
  TBT but pushed FCP/LCP later; replaced by fixes 4 and 5. Removed from the code.
- *Dropping font weight 500:* measurably faster, but would change the approved visual design.
  Not done.

Nothing was hidden, no content or functionality removed, no audit disabled and no Lighthouse
throttling or scoring setting changed.

## 6. Splash HI mobile: first-session median 94 → validated median 99

- LCP element: `img.splash__wordmark` (Hindi wordmark, 23 KB, preloaded — load delay 0).
- In the first session the LCP was limited by **render delay** (≈ 2.6 s in the slow runs vs
  ≈ 1.6 s in the 99 runs), giving a bimodal 94 / 99 while the computer was short of memory.
- Owner decisions after that session: do **not** preload Hindi fonts for English-only visitors;
  do **not** add a static splash to `index.html`; keep the current optimizations; re-validate
  with more free memory before deciding whether any code change is needed.
- Validation result (§8): **71 / 99 / 99 → median 99**, with LCP 2.1 s in all three runs.
  **No code change is needed.**

## 7. Checks after the fixes

| Check | Result |
|---|---|
| `npm run typecheck` | ✅ clean |
| `npm test` (unit) | ✅ 131 passed |
| `npm run build` | ✅ JS 23.43 KB gz, CSS 6.55 KB gz |
| `npm run assets` | ✅ originals verified unchanged (SHA-256, 12 files); existing derived files byte-identical; new: 2 icon PNGs |
| Browser/E2E suites (incl. the 8 visual baselines) | ✅ re-run in the validation session (§8): **207 passed, 54 skipped by design, 0 failed** |

## 8. Validation session (owner request, same day)

**Memory.** Free memory was checked first: 1.05 GB (14 %) — too low, so the session stopped
and the owner freed memory. On resuming: **1.71 GB free of 7.33 GB**. To stay within it,
Lighthouse ran one audit at a time with nothing else running, and the browser suites ran with
a single worker in four chunks; free memory stayed between 1.35 and 2.13 GB throughout.

**Same setup as §2.** Production build served from port 4173 (`npm run build` + the existing
`vite preview` process). The runner file is byte-identical to
`phase-3-evidence/lighthouse/runner-lhrun.cjs`; Lighthouse **12.8.2**; Chrome
**158.0.8127.37**; default settings; same splash (first visit) and homepage (saved language,
cold cache) methods.

**Lighthouse — every run, nothing discarded** (Performance / Accessibility / Best Practices / SEO):

| Audit | Score | FCP | LCP | TBT | CLS | Speed Index | Lighthouse `benchmarkIndex` |
|---|---|---|---|---|---|---|---|
| Homepage HI mobile — run 3 (missing run) | 66/100/100/100 | 1.7 s | 2.4 s | 3,100 ms | 0 | 3.8 s | 1,633 |
| Homepage HI desktop — run 3 (missing run) | 71/100/100/100 | 0.4 s | 0.6 s | 740 ms | 0.005 | 1.8 s | 1,120 |
| Splash HI mobile — fresh 1 | 71/100/100/100 | 1.2 s | 2.1 s | 2,090 ms | 0 | 2.8 s | 1,101 |
| Splash HI mobile — fresh 2 | 99/100/100/100 | 1.2 s | 2.1 s | 0 ms | 0 | 1.4 s | 2,300 |
| Splash HI mobile — fresh 3 | 99/100/100/100 | 1.2 s | 2.1 s | 10 ms | 0 | 1.5 s | 2,463 |

**Medians:** Splash HI mobile (fresh 1–3) **99**. Homepage HI mobile (97, 97, 66) **97**.
Homepage HI desktop (100, 98, 71) **98**.

**Why three runs scored low (diagnostics, not guesswork).**
- The difference is entirely Total Blocking Time; LCP and FCP are identical to the good runs
  (the Hindi splash's LCP is 2.1 s in all three).
- Lighthouse's own host-speed measurement (`benchmarkIndex`) was **1,100–1,630** in exactly
  those runs against **≈ 2,300–2,460** in normal runs — the computer was running at roughly
  half speed (memory pressure / background activity).
- The extra main-thread time is **unattributable** ("Other": 2,843 ms in Splash HI fresh 1 vs
  263 ms in fresh 2; 4,089 ms in Homepage HI mobile run 3 vs 596 ms in run 2), i.e. not the
  page's script, style or layout work, which stays small in all runs.
- Conclusion: host contention, not a code regression. All medians meet the criterion, so no
  code change was made. A machine with more free RAM would give more consistent single runs.

**Browser / E2E suite** (`--workers=1`, chunks; real Chrome/Edge via `PDF_CHANNELS=1`):

| Chunk | Passed | Skipped (by design) | Failed |
|---|---|---|---|
| desktop-chromium — foundation, responsive (12 viewports × EN/HI), site, **8 approved visual baselines** | 61 | 0 | 0 |
| mobile-chromium (Pixel 7) | 26 | 35 | 0 |
| site-firefox, site-webkit, site-iphone15-emulated | 47 | 1 | 0 |
| pdf-* (Chromium, Firefox, WebKit, Pixel 7, iPhone 15, Chrome 158, Edge 158) | 73 | 18 | 0 |
| **Total** | **207** | **54** | **0** |

- The visual baselines were compared, not regenerated (no `--update-snapshots`); the 8 files
  keep their approved timestamps. So the font-fallback, preload and lazy-section changes
  cause no visual regression, and the functional suites (navigation incl. section jumps,
  language, gallery, entry, resume, PDF export) show no functional regression.
- `npm run typecheck` clean · 131 unit tests passed · `npm run build` unchanged (JS 23.43 KB gz)
  · 12 original PNGs identical to their committed versions.
- No code was changed in this session.

_Later audit on the current code (2026-12-04): see [phase-3-report.md](phase-3-report.md) §1. The runs above are unchanged history._
