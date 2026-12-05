/**
 * Application state (Preact signals) and the autosave/restore wiring.
 * The biodata document is the single source of truth for form, preview, storage and PDF.
 */
import { batch, computed, effect, signal } from '@preact/signals';
import { getDictionary } from '../i18n';
import {
  clearDocument,
  getBrowserStorage,
  loadDocument,
  loadPrefs,
  saveDocument,
  savePrefs,
  type KeyValueStorage,
  type LoadResult,
} from '../storage/local';
import { createPhotoStore, type PhotoStore } from '../storage/photoStore';
import { debounce, type Debounced } from '../utils/debounce';
import {
  createEmptyDocument,
  hasUserContent,
  type BiodataDocument,
  type ChoiceSource,
  type Customization,
  type FamilyDetails,
  type Lang,
  type PersonalDetails,
  type PhotoCrop,
  type TemplateId,
} from './schema';

export const AUTOSAVE_DELAY_MS = 400;

/** ok · unavailable (no storage) · quota (last save failed: full) · readonly (newer app's data) */
export type StorageStatus = 'ok' | 'unavailable' | 'quota' | 'readonly';

export const uiLanguage = signal<Lang>('en');
/** False until the user picks a language (splash shows until then). */
export const languageChosen = signal(false);
export const biodata = signal<BiodataDocument>(createEmptyDocument());
export const storageStatus = signal<StorageStatus>('ok');
export const loadOutcome = signal<LoadResult['status'] | null>(null);
export const photoError = signal(false);
/** Bumped whenever the stored photo changes, so views reload it even if `hasPhoto` stays true. */
export const photoVersion = signal(0);
/**
 * What the form shows about saving. Never claims 'saved' unless a write actually succeeded:
 * idle (nothing entered yet) · saving (a change is waiting for the debounce) · saved ·
 * unavailable (no usable storage) · failed (the last write failed, e.g. device full).
 */
export type SaveState = 'idle' | 'saving' | 'saved' | 'unavailable' | 'failed';
export const saveState = signal<SaveState>('idle');

export const strings = computed(() => getDictionary(uiLanguage.value));
export const hasDraft = computed(() => hasUserContent(biodata.value));

let storage: KeyValueStorage | null = null;
let photos: PhotoStore | null = null;
let autosave: Debounced<[BiodataDocument]> | null = null;
/** Disposer of the running store; a second initStore() first tears this down (no duplicate listeners). */
let disposeCurrent: (() => void) | null = null;
/** Set by startOver(): the fresh empty document it installs must not be written back to storage. */
let skipNextSave = false;

export interface StoreOptions {
  /** Defaults to window.localStorage when usable. Pass null to simulate unavailable storage. */
  storage?: KeyValueStorage | null;
  photoStore?: PhotoStore;
  autosaveDelayMs?: number;
  /** The current time for the draft-expiry check (tests pass a fixed date). */
  now?: Date;
  /** Event targets for page-lifecycle flushes (defaults to window/document when present). */
  lifecycle?: { window?: LifecycleTarget; document?: LifecycleTarget & { readonly visibilityState: DocumentVisibilityState } };
}

interface LifecycleTarget {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** Loads saved state and starts autosave. Returns a disposer (used by tests). */
export function initStore(options: StoreOptions = {}): () => void {
  disposeCurrent?.();
  storage = options.storage === undefined ? getBrowserStorage() : options.storage;
  photos = options.photoStore ?? createPhotoStore();

  const prefs = loadPrefs(storage);
  const result = loadDocument(storage, options.now ?? new Date());
  // An expired draft takes its photo with it, so no orphaned picture stays on the device.
  if (result.status === 'expired') void photos.remove().catch(() => undefined);

  batch(() => {
    uiLanguage.value = prefs.uiLanguage ?? 'en';
    languageChosen.value = prefs.uiLanguage !== undefined;
    loadOutcome.value = result.status;
    storageStatus.value = result.status === 'unavailable' ? 'unavailable' : result.status === 'too-new' ? 'readonly' : 'ok';
    biodata.value = result.status === 'restored' ? result.doc : createEmptyDocument(uiLanguage.value);
    photoError.value = false;
    saveState.value =
      result.status === 'unavailable' ? 'unavailable' : result.status === 'too-new' ? 'failed' : result.status === 'restored' ? 'saved' : 'idle';
  });

  autosave = debounce((doc: BiodataDocument) => persist(doc), options.autosaveDelayMs ?? AUTOSAVE_DELAY_MS);

  let first = true;
  const stopEffect = effect(() => {
    const doc = biodata.value;
    if (first) {
      first = false; // don't re-save what was just loaded
      return;
    }
    if (skipNextSave) {
      skipNextSave = false;
      return;
    }
    const status = storageStatus.peek();
    saveState.value = status === 'unavailable' ? 'unavailable' : status === 'readonly' ? 'failed' : 'saving';
    autosave?.(doc);
  });

  // Mobile browsers can kill a backgrounded tab without warning: save immediately when hidden.
  const win = options.lifecycle?.window ?? (typeof window !== 'undefined' ? window : undefined);
  const doc = options.lifecycle?.document ?? (typeof document !== 'undefined' ? document : undefined);
  const flushNow = () => autosave?.flush();
  const onVisibility = () => {
    if (doc?.visibilityState === 'hidden') flushNow();
  };
  win?.addEventListener('pagehide', flushNow);
  doc?.addEventListener('visibilitychange', onVisibility);

  const dispose = () => {
    if (disposeCurrent === dispose) disposeCurrent = null;
    autosave?.flush();
    stopEffect();
    win?.removeEventListener('pagehide', flushNow);
    doc?.removeEventListener('visibilitychange', onVisibility);
    autosave = null;
  };
  disposeCurrent = dispose;
  return dispose;
}

function persist(doc: BiodataDocument): void {
  // Data from a newer app version is never overwritten; with no storage object there is nothing
  // to write to. A *failed write* (quota, transient error) is retried on the next change.
  if (storageStatus.peek() === 'readonly' || storage === null) return;
  const result = saveDocument(storage, doc);
  storageStatus.value = result === 'ok' ? 'ok' : result;
  saveState.value = result === 'ok' ? 'saved' : result === 'quota' ? 'failed' : 'unavailable';
}

/** Saves any pending change immediately. */
export function flushAutosave(): void {
  autosave?.flush();
}

// ---------------------------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------------------------

function update(change: (doc: BiodataDocument) => BiodataDocument): void {
  const next = change(biodata.peek());
  biodata.value = { ...next, updatedAt: new Date().toISOString() };
}

/**
 * Sets (and saves) the UI language. While the biodata is still empty, its output language
 * follows, so a new biodata starts in the language the user browses in; once anything has
 * been entered — or the user picks the biodata language explicitly afterwards — it is kept.
 */
export function setUiLanguage(lang: Lang): void {
  batch(() => {
    uiLanguage.value = lang;
    languageChosen.value = true;
    if (!hasUserContent(biodata.peek()) && biodata.peek().outputLanguage !== lang) setOutputLanguage(lang);
  });
  savePrefs(storage, { uiLanguage: lang });
}

export function updatePersonal<K extends Exclude<keyof PersonalDetails, 'hasPhoto'>>(key: K, value: PersonalDetails[K]): void {
  update((d) => ({ ...d, personal: { ...d.personal, [key]: value } }));
}

/** Sets religion or complexion together with how it was chosen (none when cleared). */
export function setChoice(field: 'religion' | 'complexion', value: string, source: ChoiceSource | undefined): void {
  update((d) => {
    const personal = { ...d.personal, [field]: value };
    const marker = `${field}Choice` as const;
    if (source) personal[marker] = source;
    else delete personal[marker];
    return { ...d, personal };
  });
}

export function updateFamily<K extends keyof FamilyDetails>(key: K, value: FamilyDetails[K]): void {
  update((d) => ({ ...d, family: { ...d.family, [key]: value } }));
}

export function setTemplate(templateId: TemplateId): void {
  update((d) => ({ ...d, templateId }));
}

export function setOutputLanguage(outputLanguage: Lang): void {
  update((d) => ({ ...d, outputLanguage }));
}

export function updateCustomization(change: (c: Customization) => Customization): void {
  update((d) => ({ ...d, customization: change(d.customization) }));
}

/** D5: resets every customization of the current biodata; the user's data is kept. */
export function restoreOriginalDesign(): void {
  update((d) => ({ ...d, customization: {} }));
}

export function setPhotoCrop(photoCrop: PhotoCrop | null): void {
  update((d) => ({ ...d, photoCrop }));
}

/** Stores (or with null, removes) the original photo in IndexedDB. Returns false on failure. */
export async function setPhoto(photo: Blob | null): Promise<boolean> {
  try {
    if (photo) await photos?.save(photo);
    else await photos?.remove();
  } catch {
    photoError.value = true;
    return false;
  }
  photoError.value = false;
  batch(() => {
    update((d) => ({ ...d, photoCrop: null, personal: { ...d.personal, hasPhoto: photo !== null } }));
    photoVersion.value++;
  });
  return true;
}

export async function loadPhoto(): Promise<Blob | null> {
  if (!biodata.peek().personal.hasPhoto) return null;
  try {
    return (await photos?.load()) ?? null;
  } catch {
    photoError.value = true;
    return null;
  }
}

/** Erases the saved biodata and photo from this device and starts a fresh document. */
export async function startOver(): Promise<void> {
  autosave?.cancel();
  if (storageStatus.peek() !== 'readonly') clearDocument(storage);
  try {
    await photos?.remove();
  } catch {
    /* nothing stored or storage unavailable */
  }
  skipNextSave = autosave !== null;
  batch(() => {
    biodata.value = createEmptyDocument(uiLanguage.peek());
    loadOutcome.value = 'empty';
    photoError.value = false;
    photoVersion.value++;
    saveState.value = storageStatus.peek() === 'unavailable' ? 'unavailable' : 'idle';
  });
}
