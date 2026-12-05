/** View state of the builder (not part of the biodata, never saved). */
import { signal } from '@preact/signals';
import type { FitReport } from './BiodataPage';

export type BuilderTab = 'form' | 'preview';

/** Which panel a phone shows. Kept while moving between the form steps. */
export const builderTab = signal<BuilderTab>('form');

/** How the current content fits the page (drives the size note and the "too long" warning). */
export const fitReport = signal<FitReport>({ step: 1, overflow: false, beyond: [] });

export function reportFit(next: FitReport): void {
  const now = fitReport.peek();
  if (now.step === next.step && now.overflow === next.overflow && now.beyond.join() === next.beyond.join()) return;
  fitReport.value = next;
}
