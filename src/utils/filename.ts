/**
 * PDF filename rule (architecture.md §5.6, locked requirement 10):
 *   <username>_BIO-DATA_ARIL-Labs.pdf
 *
 * <username> is the Name field: Unicode-normalized, whitespace → "_", only letters, combining
 * marks (needed for Devanagari), digits, "-" and "." kept, max 60 characters without splitting
 * a character, "Biodata" when nothing usable remains.
 */
export const PDF_SUFFIX = '_BIO-DATA_ARIL-Labs';
export const FALLBACK_USERNAME = 'Biodata';
export const MAX_USERNAME_LENGTH = 60;

export function sanitizeUsername(name: string): string {
  let s = name.normalize('NFC').trim();
  s = s.replace(/\s+/gu, '_');
  // Keep letters, marks (matras, virama, nukta), numbers, "_", "-", "."; drop everything else
  // (path separators, reserved characters, control characters, emoji, ZWJ/ZWNJ).
  s = s.replace(/[^\p{L}\p{M}\p{N}_.-]/gu, '');
  s = s.replace(/_+/g, '_').replace(/^[_.-]+|[_.-]+$/g, '');
  s = truncateGraphemes(s, MAX_USERNAME_LENGTH).replace(/[_.-]+$/g, '');
  // A leftover mark with no base letter is not a usable name.
  return /[\p{L}\p{N}]/u.test(s) ? s : FALLBACK_USERNAME;
}

/** Filename stem without extension (also used as the print-dialog suggestion). */
export function pdfBaseName(name: string): string {
  return `${sanitizeUsername(name)}${PDF_SUFFIX}`;
}

export function pdfFileName(name: string): string {
  return `${pdfBaseName(name)}.pdf`;
}

/** Cuts to at most `max` code points without splitting a grapheme (e.g. क्ष stays whole). */
function truncateGraphemes(s: string, max: number): string {
  if ([...s].length <= max) return s;
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let out = '';
  let count = 0;
  for (const { segment } of segmenter.segment(s)) {
    const len = [...segment].length;
    if (count + len > max) break;
    out += segment;
    count += len;
  }
  return out;
}
