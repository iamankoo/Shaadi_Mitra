/**
 * localStorage persistence for the biodata document and app preferences.
 * Everything stays on the user's device (owner decision D8). Never throws: storage can be
 * missing (private mode), full (quota) or hold corrupt/foreign data.
 */
import { migrate } from '../state/migrations';
import { LANGS, type BiodataDocument, type Lang } from '../state/schema';
import { isObj, sanitizeDocument } from '../state/validate';

export const DOC_KEY = 'shaadi-mitra:document';
export const PREFS_KEY = 'shaadi-mitra:prefs';

/**
 * A saved draft that has not been changed for more than this long is erased when the app next
 * starts (privacy on shared devices; owner requirement for Phase 4). Measured from the document's
 * own `updatedAt`, which every change re-stamps; opening or viewing the draft does not extend it.
 */
export const DRAFT_MAX_AGE_DAYS = 7;
export const DRAFT_MAX_AGE_MS = DRAFT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

/**
 * True when `updatedAt` is a valid timestamp more than DRAFT_MAX_AGE_MS before `now`.
 * A missing/unparseable timestamp, or one in the future (clock change), is NOT treated as expired:
 * when in doubt, the user's data is kept.
 */
export function isDraftExpired(updatedAt: unknown, now: Date): boolean {
  if (typeof updatedAt !== 'string') return false;
  const saved = Date.parse(updatedAt);
  if (Number.isNaN(saved)) return false;
  return now.getTime() - saved > DRAFT_MAX_AGE_MS;
}

/** The subset of the Web Storage API we use (lets tests pass an in-memory implementation). */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Returns window.localStorage if it is present and writable, otherwise null. */
export function getBrowserStorage(): KeyValueStorage | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = 'shaadi-mitra:probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export type LoadResult =
  | { status: 'empty' }
  | { status: 'restored'; doc: BiodataDocument }
  /** Data existed but could not be read; it has been discarded. */
  | { status: 'corrupt' }
  /** Saved by a newer version of the app; left untouched and must not be overwritten. */
  | { status: 'too-new' }
  /** Older than DRAFT_MAX_AGE_DAYS; it has been erased. */
  | { status: 'expired' }
  | { status: 'unavailable' };

export function loadDocument(storage: KeyValueStorage | null, now: Date = new Date()): LoadResult {
  if (!storage) return { status: 'unavailable' };
  let raw: string | null;
  try {
    raw = storage.getItem(DOC_KEY);
  } catch {
    return { status: 'unavailable' };
  }
  if (raw === null) return { status: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    discard(storage);
    return { status: 'corrupt' };
  }
  const migrated = migrate(parsed);
  if (migrated.status === 'too-new') return { status: 'too-new' };
  // Checked on the migrated raw data (before sanitizing, which would re-stamp a missing date).
  if (migrated.status === 'ok' && isDraftExpired(migrated.data.updatedAt, now)) {
    discard(storage);
    return { status: 'expired' };
  }
  const doc = migrated.status === 'ok' ? sanitizeDocument(migrated.data) : null;
  if (!doc) {
    discard(storage);
    return { status: 'corrupt' };
  }
  return { status: 'restored', doc };
}

export type SaveResult = 'ok' | 'quota' | 'unavailable';

export function saveDocument(storage: KeyValueStorage | null, doc: BiodataDocument): SaveResult {
  if (!storage) return 'unavailable';
  try {
    storage.setItem(DOC_KEY, JSON.stringify(doc));
    return 'ok';
  } catch (err) {
    return isQuotaError(err) ? 'quota' : 'unavailable';
  }
}

export function clearDocument(storage: KeyValueStorage | null): void {
  discard(storage);
}

function discard(storage: KeyValueStorage | null): void {
  try {
    storage?.removeItem(DOC_KEY);
  } catch {
    /* nothing more we can do */
  }
}

function isQuotaError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22)
  );
}

// ---------------------------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------------------------

export interface Prefs {
  /** UI language chosen on the splash screen / language switch. Absent until first chosen. */
  uiLanguage?: Lang;
}

export function loadPrefs(storage: KeyValueStorage | null): Prefs {
  try {
    const raw = storage?.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isObj(parsed)) return {};
    const lang = parsed.uiLanguage;
    return typeof lang === 'string' && (LANGS as readonly string[]).includes(lang) ? { uiLanguage: lang as Lang } : {};
  } catch {
    return {};
  }
}

export function savePrefs(storage: KeyValueStorage | null, prefs: Prefs): SaveResult {
  if (!storage) return 'unavailable';
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
    return 'ok';
  } catch (err) {
    return isQuotaError(err) ? 'quota' : 'unavailable';
  }
}
