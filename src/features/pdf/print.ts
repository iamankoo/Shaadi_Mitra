/**
 * Secondary "Print / Save as PDF" (method P, architecture.md §5.5).
 *
 * A clone of the A4 biodata page is placed in `#print-host`, a direct child of <body>; the
 * print stylesheet hides everything else, so exactly one A4 page prints. Images that carry a
 * `data-print-src` switch to that JPEG print copy in the clone: browsers embed JPEG in the PDF
 * unchanged but re-encode WebP losslessly (2.5–2.8 MB → ≈ 0.6–0.8 MB per biodata).
 * The document title is temporarily set to the filename stem because most browsers use it as
 * the *suggested* "Save as PDF" name — a suggestion only; the user picks the final name (D20).
 */
import './print.css';
import { pdfBaseName } from '../../utils/filename';

/** Puts a print-ready clone of `page` in the print host. Resolves to a cleanup function. */
export async function preparePrint(page: HTMLElement, name: string): Promise<() => void> {
  document.getElementById('print-host')?.remove();
  const host = document.createElement('div');
  host.id = 'print-host';
  host.setAttribute('aria-hidden', 'true');
  const clone = page.cloneNode(true) as HTMLElement;
  const swaps: Promise<unknown>[] = [];
  for (const img of clone.querySelectorAll<HTMLImageElement>('img[data-print-src]')) {
    img.src = img.dataset.printSrc!;
    swaps.push(img.decode().catch(() => undefined));
  }
  host.append(clone);
  document.body.append(host);
  await Promise.all(swaps);

  const previousTitle = document.title;
  document.title = pdfBaseName(name);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    document.title = previousTitle;
    host.remove();
  };
}

/** Warms the HTTP cache with the print copies so Print opens without a visible wait. */
export function preloadPrintImages(page: HTMLElement): void {
  for (const img of page.querySelectorAll<HTMLImageElement>('img[data-print-src]')) {
    const pre = new Image();
    pre.src = img.dataset.printSrc!;
  }
}

export async function printBiodata(page: HTMLElement, name: string): Promise<void> {
  const cleanup = await preparePrint(page, name);
  const onAfter = () => {
    window.removeEventListener('afterprint', onAfter);
    cleanup();
  };
  window.addEventListener('afterprint', onAfter);
  // Desktop browsers block here until the dialog closes; some mobile browsers return at once
  // and fire `afterprint` later, so cleanup waits for the event (with a long safety timer).
  window.print();
  setTimeout(onAfter, 120_000);
}
