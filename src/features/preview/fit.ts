import { PAGE } from '../../templates/types';

/**
 * Overflow strategy: keep normal typography; if the content is taller than the template's safe
 * area, step the text size down; below the smallest step, report "content too long" (and which
 * entries do not fit). Text is never shrunk beyond the last step and never silently dropped.
 */
export const BASE_FONT_PT = 11;
/** Multipliers of the base size. The last one (8.8 pt) is the smallest we consider readable. */
export const FIT_STEPS = [1, 0.95, 0.9, 0.85, 0.8] as const;
export const MIN_FONT_PT = BASE_FONT_PT * FIT_STEPS[FIT_STEPS.length - 1]!;
/** Sub-pixel slack for layout rounding. */
export const FIT_TOLERANCE_PX = 0.5;

export interface FitChoice {
  step: number;
  overflow: boolean;
}

/** Tries each step from the largest down; `contentHeight(step)` lays out and returns the height. */
export function chooseFit(contentHeight: (step: number) => number, available: number, steps: readonly number[] = FIT_STEPS): FitChoice {
  for (const step of steps) {
    if (contentHeight(step) <= available + FIT_TOLERANCE_PX) return { step, overflow: false };
  }
  return { step: steps[steps.length - 1]!, overflow: true };
}

/** Ids (in page order, without repeats) of the entries whose bottom edge is below the limit. */
export function entriesBeyond<T extends string>(entries: readonly { id: T; bottom: number }[], limit: number): T[] {
  return [...new Set(entries.filter((e) => e.bottom > limit + FIT_TOLERANCE_PX).map((e) => e.id))];
}

const PX_PER_MM = 96 / 25.4;
/** The page's natural (unscaled) size in CSS pixels. */
export const PAGE_PX = { width: PAGE.widthMm * PX_PER_MM, height: PAGE.heightMm * PX_PER_MM };

/**
 * Uniform scale that fits the page into the frame width — and, in the desktop split view, keeps
 * the whole sheet within the window height as long as that stays readable. Never above 1:1.
 */
export function previewScale(frameWidth: number, maxHeight: number | null): number {
  let scale = Math.min(1, frameWidth / PAGE_PX.width);
  if (maxHeight !== null) scale = Math.min(scale, Math.max(maxHeight / PAGE_PX.height, 0.45));
  return scale;
}
