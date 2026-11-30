import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { DOC_KEY, PREFS_KEY, saveDocument } from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import { SCHEMA_VERSION, createEmptyDocument } from '../../src/state/schema';
import {
  AUTOSAVE_DELAY_MS,
  biodata,
  hasDraft,
  initStore,
  languageChosen,
  loadOutcome,
  loadPhoto,
  restoreOriginalDesign,
  setOutputLanguage,
  setPhoto,
  setTemplate,
  setUiLanguage,
  startOver,
  storageStatus,
  strings,
  uiLanguage,
  updateCustomization,
  updateFamily,
  updatePersonal,
} from '../../src/state/store';
import { FakeLifecycle, MemoryStorage } from './helpers';

let dispose: (() => void) | undefined;
let storage: MemoryStorage;
let lifecycle: FakeLifecycle;

function start(s: MemoryStorage | null = storage) {
  lifecycle = new FakeLifecycle();
  dispose = initStore({
    storage: s,
    photoStore: createPhotoStore(new IDBFactory()),
    lifecycle: { window: lifecycle, document: lifecycle },
  });
}

const saved = () => JSON.parse(storage.data.get(DOC_KEY) ?? 'null');

beforeEach(() => {
  vi.useFakeTimers();
  storage = new MemoryStorage();
});

afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.useRealTimers();
});

describe('store: startup', () => {
  it('first visit: no language chosen, empty document, English by default', () => {
    start();
    expect(languageChosen.value).toBe(false);
    expect(uiLanguage.value).toBe('en');
    expect(loadOutcome.value).toBe('empty');
    expect(hasDraft.value).toBe(false);
  });

  it('restores the saved document and language', () => {
    const doc = createEmptyDocument('hi');
    doc.personal.name = 'सीमा';
    saveDocument(storage, doc);
    storage.data.set(PREFS_KEY, JSON.stringify({ uiLanguage: 'hi' }));
    start();
    expect(loadOutcome.value).toBe('restored');
    expect(biodata.value.personal.name).toBe('सीमा');
    expect(uiLanguage.value).toBe('hi');
    expect(languageChosen.value).toBe(true);
    expect(strings.value.app.name).toBe('शादी मित्र');
    expect(hasDraft.value).toBe(true);
  });

  it('does not re-save what it just loaded', () => {
    const doc = createEmptyDocument();
    doc.personal.name = 'A';
    saveDocument(storage, doc);
    const setItem = vi.spyOn(storage, 'setItem');
    start();
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS * 3);
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe('store: autosave', () => {
  it('saves after the debounce delay, coalescing rapid edits', () => {
    start();
    const setItem = vi.spyOn(storage, 'setItem');
    updatePersonal('name', 'R');
    updatePersonal('name', 'Ra');
    updatePersonal('name', 'Rahul');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1);
    expect(setItem).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(saved().personal.name).toBe('Rahul');
  });

  it('flushes immediately on pagehide and when the tab is hidden', () => {
    start();
    updateFamily('address', 'Jaipur');
    lifecycle.dispatch('pagehide');
    expect(saved().family.address).toBe('Jaipur');

    updateFamily('address', 'Jodhpur');
    lifecycle.visibilityState = 'visible';
    lifecycle.dispatch('visibilitychange');
    expect(saved().family.address).toBe('Jaipur');
    lifecycle.visibilityState = 'hidden';
    lifecycle.dispatch('visibilitychange');
    expect(saved().family.address).toBe('Jodhpur');
  });

  it('a saved draft survives a simulated reload', () => {
    start();
    updatePersonal('name', 'प्रिया क्षत्रिय');
    updatePersonal('height', { feet: 5, inches: 4 });
    setTemplate('template-3');
    dispose!();
    dispose = undefined;
    start();
    expect(biodata.value.personal.name).toBe('प्रिया क्षत्रिय');
    expect(biodata.value.personal.height).toEqual({ feet: 5, inches: 4 });
    expect(biodata.value.templateId).toBe('template-3');
  });

  it('keeps working in memory when storage is unavailable', () => {
    start(null);
    expect(storageStatus.value).toBe('unavailable');
    updatePersonal('name', 'Still works');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(biodata.value.personal.name).toBe('Still works');
  });

  it('reports a full device and recovers when space frees up', () => {
    start();
    storage.failWith = 'quota';
    updatePersonal('name', 'X');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(storageStatus.value).toBe('quota');
    storage.failWith = null;
    updatePersonal('name', 'Y');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(storageStatus.value).toBe('ok');
    expect(saved().personal.name).toBe('Y');
  });

  it('never overwrites data saved by a newer app version', () => {
    const future = JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, personal: { name: 'future' } });
    storage.data.set(DOC_KEY, future);
    start();
    expect(storageStatus.value).toBe('readonly');
    updatePersonal('name', 'old app edit');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    lifecycle.dispatch('pagehide');
    expect(storage.data.get(DOC_KEY)).toBe(future);
  });

  it('stamps updatedAt on every change', () => {
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'));
    start();
    updatePersonal('religion', 'Hindu');
    expect(biodata.value.updatedAt).toBe('2026-11-30T12:00:00.000Z');
  });
});

describe('store: actions', () => {
  it('setUiLanguage switches strings and persists the choice', () => {
    start();
    setUiLanguage('hi');
    expect(uiLanguage.value).toBe('hi');
    expect(languageChosen.value).toBe(true);
    expect(strings.value.nav.home).toBe('होम');
    expect(JSON.parse(storage.data.get(PREFS_KEY)!)).toEqual({ uiLanguage: 'hi' });
  });

  it('an empty biodata follows the UI language; an explicit choice afterwards is kept (Phase 3)', () => {
    start();
    setUiLanguage('hi');
    expect(biodata.value.outputLanguage).toBe('hi');
    setOutputLanguage('en'); // chosen on the Create Biodata screen
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    dispose?.();
    start(); // reload: nothing resets it
    expect(biodata.value.outputLanguage).toBe('en');
    expect(uiLanguage.value).toBe('hi');
  });

  it('a biodata with content keeps its language when the UI language changes', () => {
    start();
    setUiLanguage('en');
    updatePersonal('name', 'अदिति');
    setUiLanguage('hi');
    expect(biodata.value.outputLanguage).toBe('en');
    expect(biodata.value.personal.name).toBe('अदिति'); // values never translated (D4)
  });

  it('restoreOriginalDesign clears customization but keeps data (D5)', () => {
    start();
    updatePersonal('name', 'Keep me');
    updateCustomization((c) => ({ ...c, fontScale: 1.2, hiddenFields: ['religion'] }));
    expect(biodata.value.customization.fontScale).toBe(1.2);
    restoreOriginalDesign();
    expect(biodata.value.customization).toEqual({});
    expect(biodata.value.personal.name).toBe('Keep me');
  });

  it('stores and removes the photo, tracking hasPhoto', async () => {
    vi.useRealTimers();
    start();
    const photo = new Blob([new Uint8Array([9, 9, 9])], { type: 'image/jpeg' });
    expect(await setPhoto(photo)).toBe(true);
    expect(biodata.value.personal.hasPhoto).toBe(true);
    expect((await loadPhoto())?.size).toBe(3);
    expect(await setPhoto(null)).toBe(true);
    expect(biodata.value.personal.hasPhoto).toBe(false);
    expect(await loadPhoto()).toBeNull();
  });

  it('startOver erases the saved biodata and photo', async () => {
    vi.useRealTimers();
    start();
    setUiLanguage('hi');
    updatePersonal('name', 'Erase me');
    await setPhoto(new Blob([new Uint8Array([1])], { type: 'image/jpeg' }));
    await startOver();
    expect(storage.data.has(DOC_KEY)).toBe(false);
    expect(biodata.value.personal.name).toBe('');
    expect(biodata.value.outputLanguage).toBe('hi');
    expect(hasDraft.value).toBe(false);
    expect(await loadPhoto()).toBeNull();
  });
});
