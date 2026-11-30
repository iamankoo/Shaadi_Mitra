/**
 * Renders a page component off-screen at its natural A4 size for export, so the PDF is the
 * same whatever the viewport (320 px phone or 1920 px desktop) and however the on-screen
 * preview is scaled. The stage exists only while an export runs.
 */
import { render, type VNode } from 'preact';

export async function withExportStage<T>(page: VNode, run: (pageEl: HTMLElement) => Promise<T>): Promise<T> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.setAttribute('data-export-stage', '');
  // Laid out normally (so fonts, images and text positions are real) but never visible,
  // never interactive and outside the document's scrollable area.
  Object.assign(host.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    opacity: '0',
    pointerEvents: 'none',
    zIndex: '-1',
    contain: 'layout style',
  });
  document.body.append(host);
  try {
    render(page, host);
    const el = host.firstElementChild;
    if (!(el instanceof HTMLElement)) throw new Error('Export page did not render');
    return await run(el);
  } finally {
    render(null, host);
    host.remove();
  }
}
