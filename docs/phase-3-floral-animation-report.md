# Phase 3 — Falling flowers & leaves (implementation and testing report)

_2026-12-01 · added to Phase 3 before its final commit · approved by the owner after testing on
localhost_

## 1. Source images (`live-effect/`, owner-supplied, git-ignored, never modified)

| File | Size (px) | Content | Transparent area | Used as |
|---|---|---|---|---|
| drop 1 | 1200 × 1233 | pink cosmos | 38.8 % | `cosmos-pink.webp` — flower |
| drop 2 | 5000 × 5000 | pink daisy | 39.8 % | `daisy-pink.webp` — flower |
| drop 3 | 500 × 500 | blue anemone | 39.4 % | not used (blue is off-palette) |
| drop 4 | 1414 × 1393 | red lily | 37.7 % | `lily-red.webp` — flower |
| drop 5 | 3000 × 2923 | small green leaf | 80.3 % | `leaf-green.webp` — leaf |
| drop 6 | 535 × 647 | monstera leaf | 43.4 % | not used (heavy, tropical) |
| drop 7 | 1309 × 1140 | green herb sprig | 69.3 % | `sprig-green.webp` — leaf |
| drop 8 | 6000 × 4937 | pink rose with leaves | 42.2 % | `rose-pink.webp` — flower |
| drop 9 | 3000 × 2943 | red rose | 33.5 % | `rose-red.webp` — flower |
| drop 10 | 4026 × 6181 | long-stemmed red rose | 64.7 % | `rose-stem-red.webp` — flower (owner's decision) |

All are RGBA PNGs with real transparency. `npm run assets` trims transparent margins and
writes 128 px (longest side) WebP copies to `public/images/petals/` — **8 sprites, ≈ 40 KB in
total** (largest 7 KB); aspect ratios and transparency kept. The script verifies by SHA-256
that the sources are unchanged, and keeps the committed copies when `live-effect/` is absent.

## 2. Architecture

| File | Role |
|---|---|
| `src/features/petals/engine.ts` | Pure simulation (no DOM): intensity settings, sprite list, particle spawn / motion / pose, `PetalSystem` (limits, irregular spawning, resize, clear). Injectable random source for tests. |
| `src/features/petals/PetalLayer.tsx` | Renders the system: one fixed layer, pool of 24 reused `<img>`, one `requestAnimationFrame` loop. |
| `src/features/petals/screens.ts` | Route → screen kind → intensity. |
| `src/features/petals/petals.css` | Layer styles, reduced-motion and print rules. |
| `src/app/App.tsx` | Renders one `<PetalLayer>` whose intensity follows the current route. |

**Motion per particle:** random start across the top edge, just above the viewport; eases to a
random terminal fall speed; slow horizontal drift that reverses at random moments (≈ 0.22 per
second); a slow wave plus a faster flutter (random amplitudes, frequencies and phases); spin
clockwise or anticlockwise at a random speed; a gentle scaleX "turn"; size, lifetime and
opacity vary per particle; fade-in ≈ 0.8 s and fade-out ≈ 1.5 s; removed when it leaves the
viewport or its lifetime ends. Spawn gaps are 40–160 % of the screen's mean interval.

**Opacity (owner request):** peak opacity 90–95 % (was 62–95 %); the sprites themselves are
94–98 % opaque inside the flower.

**Drop 10:** registered as a flower with weight 1 of 15 (≈ 7 % of blooms — unit-tested to stay
between 4 % and 10 %) and `sizeScale` 0.75, so the tall rose's height (24–48 px on desktop)
matches the other blooms; it gets the same random spin, speed and sway.

**Intensity (central: `SCREEN_INTENSITY` / `INTENSITY` in `engine.ts`):**

| Screen | Setting | Max particles / mean spawn interval |
|---|---|---|
| Splash | high | 22 / 0.38 s |
| Homepage, template gallery | medium | 12 / 0.9 s |
| Biodata form (Create Biodata), live preview | low | 6 / 2 s |
| Customization editor | veryLow | 3 / 4.2 s |
| Dev tools (PDF lab, type specimen) | off | — |

Phones (< 600 px) get ×0.6, tablets ×0.8, devices reporting ≤ 2 GB memory a further ×0.5; never
more than 24 (the pool size). Live preview and customization screens arrive in Phases 5 and 7.

**Safety and accessibility:** `aria-hidden`, `pointer-events: none`, `position: fixed`,
`contain: strict`, z-index 5 (above content, below header z 10 / tab bar z 20 / notices);
transforms and opacity only — no layout changes. Paused while the tab is hidden (no time jump
on resume: frame gaps capped at 0.1 s). `prefers-reduced-motion: reduce` stops the loop and
clears all particles (and reacts to the setting changing). Hidden when printing. Unmount
cancels the frame, removes listeners and every pooled element. Route changes retune the same
loop — never a second one. No network requests beyond the local sprites; no libraries.

## 3. Tests

| Check | Result |
|---|---|
| Unit — `tests/unit/petals.test.ts` (17 tests): intensity ordering and per-screen settings, route mapping, device scaling and pool cap, spawn within the viewport just above the top, aspect ratio and size per kind, randomised parameters, both spin directions, opacity ≥ 90 %, sprite mix incl. drop 10 share, downward motion with two-way sway and fades, direction reversals, finish conditions, limits over 2 simulated minutes, irregular spawn gaps, intensity retuning and `off`, frame-gap clamp, `clear()`, resize | ✅ 148 / 148 unit tests pass (whole suite) |
| `npm run typecheck` · `npm run build` | ✅ clean · JS 25.74 KB gz (budget 60 KB) |
| Live check in the owner's Chrome (new tab, localhost): splash = high, 1 loop, 17 particles; after choosing हिन्दी → home = medium, still 1 layer / 1 loop, no horizontal overflow | ✅ |
| Owner's manual test on `http://localhost:5288` (all screens, opacity change, drop 10) | ✅ approved ("perfect") |
| Browser suite incl. `tests/e2e/petals.spec.ts` (sprites load with registered proportions, semantics, route/language changes with one loop, `off` cleanup, hidden-tab pause/resume, reduced motion, no layout shift, fixed pool, resize) and the 8 visual baselines under reduced motion | ⚠️ **not run before the commit** — free memory was 0.83–0.87 GB; the owner chose to commit after testing manually. Run with `--workers=1` when memory allows. |

The 8 approved visual baselines are unchanged (not regenerated). `tests/e2e/visual.spec.ts` now
emulates reduced motion so the random layer is off during the exact comparison.
