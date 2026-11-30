/**
 * Saves a generated file with an exact filename (primary "Download PDF", D20).
 * `<a download>` + Blob URL: supported by every target browser (Safari / iOS Safari 13+).
 * Nothing leaves the device — the Blob URL is local to this page.
 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  // Revoking immediately cancels the download in some browsers (notably Safari/iOS);
  // a generous delay keeps the file available while the browser reads it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
