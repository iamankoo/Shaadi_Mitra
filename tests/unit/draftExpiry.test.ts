/**
 * Seven-day draft expiry (Phase 4 review). Time is controlled with fixed timestamps — nothing
 * waits for real days. A draft older than DRAFT_MAX_AGE_DAYS (measured from its `updatedAt`) is
 * erased when the app starts; anything ambiguous is kept.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  DOC_KEY,
  DRAFT_MAX_AGE_DAYS,
  DRAFT_MAX_AGE_MS,
  isDraftExpired,
  loadDocument,
  saveDocument,
} from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import { SCHEMA_VERSION, createEmptyDocument } from '../../src/state/schema';
import {
  AUTOSAVE_DELAY_MS,
  biodata,
  hasDraft,
  initStore,
  loadOutcome,
  loadPhoto,
  saveState,
  setPhoto,
  storageStatus,
  updatePersonal,
} from '../../src/state/store';
import { FakeLifecycle, MemoryStorage } from './helpers';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date('2026-12-02T10:00:00.000Z');
const after = (ms: number) => new Date(T0.getTime() + ms);

/** A saved draft last changed at T0. */
function draftSavedAtT0(storage: MemoryStorage, name = 'Rahul Sharma') {
  const doc = createEmptyDocument('en', T0);
  doc.personal.name = name;
  expect(saveDocument(storage, doc)).toBe('ok');
  return doc;
}

describe('the rule', () => {
  it('is seven days', () => {
    expect(DRAFT_MAX_AGE_DAYS).toBe(7);
    expect(DRAFT_MAX_AGE_MS).toBe(7 * DAY);
  });

  it('expires only when strictly older than seven days', () => {
    const saved = T0.toISOString();
    expect(isDraftExpired(saved, after(0))).toBe(false);
    expect(isDraftExpired(saved, after(6 * DAY + 23 * 3600_000))).toBe(false);
    expect(isDraftExpired(saved, after(7 * DAY))).toBe(false); // exactly seven days: kept
    expect(isDraftExpired(saved, after(7 * DAY + 1))).toBe(true); // one millisecond later: expired
    expect(isDraftExpired(saved, after(30 * DAY))).toBe(true);
  });

  it('keeps a draft when the date is missing, invalid or in the future (when in doubt, keep)', () => {
    expect(isDraftExpired(undefined, after(100 * DAY))).toBe(false);
    expect(isDraftExpired(12345, after(100 * DAY))).toBe(false);
    expect(isDraftExpired('not a date', after(100 * DAY))).toBe(false);
    expect(isDraftExpired(after(3 * DAY).toISOString(), T0)).toBe(false); // clock moved back
  });
});

describe('loadDocument with expiry', () => {
  it('restores a draft younger than seven days, untouched', () => {
    const s = new MemoryStorage();
    const doc = draftSavedAtT0(s);
    expect(loadDocument(s, after(6 * DAY))).toEqual({ status: 'restored', doc });
    expect(s.data.has(DOC_KEY)).toBe(true);
  });

  it('restores a draft at exactly seven days', () => {
    const s = new MemoryStorage();
    draftSavedAtT0(s);
    expect(loadDocument(s, after(7 * DAY)).status).toBe('restored');
  });

  it('erases a draft older than seven days and reports it as expired', () => {
    const s = new MemoryStorage();
    draftSavedAtT0(s);
    expect(loadDocument(s, after(7 * DAY + 1))).toEqual({ status: 'expired' });
    expect(s.data.has(DOC_KEY)).toBe(false);
    // Predictable afterwards: the next start simply finds nothing.
    expect(loadDocument(s, after(8 * DAY))).toEqual({ status: 'empty' });
  });

  it('never deletes data saved by a newer app version, however old', () => {
    const s = new MemoryStorage();
    const future = JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, updatedAt: '2020-01-01T00:00:00Z' });
    s.data.set(DOC_KEY, future);
    expect(loadDocument(s, after(400 * DAY))).toEqual({ status: 'too-new' });
    expect(s.data.get(DOC_KEY)).toBe(future);
  });

  it('keeps an old-looking draft whose date is missing or invalid (no silent loss)', () => {
    for (const updatedAt of [undefined, 'garbage', 42]) {
      const s = new MemoryStorage();
      const raw = { ...createEmptyDocument('en', T0), updatedAt };
      raw.personal.name = 'Kept';
      s.data.set(DOC_KEY, JSON.stringify(raw));
      const result = loadDocument(s, after(100 * DAY));
      expect(result.status, String(updatedAt)).toBe('restored');
    }
  });

  it('corrupt data is still reported as corrupt, not expired', () => {
    const s = new MemoryStorage();
    s.data.set(DOC_KEY, '{nope');
    expect(loadDocument(s, after(100 * DAY))).toEqual({ status: 'corrupt' });
  });

  it('does not throw and loses nothing if the erase itself fails', () => {
    const s = new MemoryStorage();
    draftSavedAtT0(s);
    s.removeItem = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    expect(loadDocument(s, after(9 * DAY))).toEqual({ status: 'expired' }); // still treated as expired
    expect(s.data.has(DOC_KEY)).toBe(true); // …and simply tried again on the next start
  });

  it('works through the current migration pipeline (a v1 document is migrated, then checked)', () => {
    const s = new MemoryStorage();
    const doc = draftSavedAtT0(s);
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loadDocument(s, after(1 * DAY)).status).toBe('restored');
    expect(loadDocument(s, after(8 * DAY)).status).toBe('expired');
  });
});

describe('store: expiry on startup', () => {
  let dispose: (() => void) | undefined;
  let storage: MemoryStorage;
  let photoFactory: IDBFactory;

  beforeEach(() => {
    storage = new MemoryStorage();
    photoFactory = new IDBFactory();
  });
  afterEach(() => {
    dispose?.();
    dispose = undefined;
    vi.useRealTimers();
  });

  const start = (now: Date) => {
    const life = new FakeLifecycle();
    dispose = initStore({ storage, photoStore: createPhotoStore(photoFactory), lifecycle: { window: life, document: life }, now });
  };

  /** Pins the clock that stamps `updatedAt` (only Date: IndexedDB still needs real timers). */
  const clockAt = (date: Date) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(date);
  };
  const savedStamp = () => JSON.parse(storage.data.get(DOC_KEY) ?? 'null')?.updatedAt;

  it('starts with a clean form, reports it, erases the draft and its photo, and does not claim anything is saved', async () => {
    // Day 0: a draft with a photo exists.
    clockAt(T0);
    start(T0);
    updatePersonal('name', 'Rahul Sharma');
    await setPhoto(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
    dispose!();
    dispose = undefined;
    expect(savedStamp()).toBe(T0.toISOString());

    // Day 8: expired.
    start(after(8 * DAY));
    expect(loadOutcome.value).toBe('expired');
    expect(biodata.value.personal.name).toBe('');
    expect(hasDraft.value).toBe(false);
    expect(storage.data.has(DOC_KEY)).toBe(false);
    expect(saveState.value).toBe('idle');
    expect(storageStatus.value).toBe('ok');
    await vi.waitFor(async () => expect(await createPhotoStore(photoFactory).load()).toBeNull());
    expect(await loadPhoto()).toBeNull();
  });

  it('a draft at day 6 is restored, with its photo', async () => {
    clockAt(T0);
    start(T0);
    updatePersonal('name', 'Rahul Sharma');
    await setPhoto(new Blob([new Uint8Array([9])], { type: 'image/png' }));
    dispose!();
    dispose = undefined;
    expect(savedStamp()).toBe(T0.toISOString());

    start(after(6 * DAY));
    expect(loadOutcome.value).toBe('restored');
    expect(biodata.value.personal.name).toBe('Rahul Sharma');
    expect(await loadPhoto()).not.toBeNull();
  });

  it('every change restarts the seven days (updatedAt is re-stamped)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    start(T0);
    updatePersonal('name', 'Day zero');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    dispose!();
    dispose = undefined;

    // Day 6: the user edits again.
    vi.setSystemTime(after(6 * DAY));
    start(after(6 * DAY));
    expect(loadOutcome.value).toBe('restored');
    updatePersonal('name', 'Day six');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    dispose!();
    dispose = undefined;

    // Day 12 is 12 days after the first save but only 6 after the last change: kept.
    start(after(12 * DAY));
    expect(loadOutcome.value).toBe('restored');
    expect(biodata.value.personal.name).toBe('Day six');
    dispose!();
    dispose = undefined;

    // Day 14 is 8 days after the last change: gone.
    start(after(14 * DAY));
    expect(loadOutcome.value).toBe('expired');
  });

  it('after expiry a new draft saves normally and is not mistaken for the old one', () => {
    vi.useFakeTimers();
    draftSavedAtT0(storage);
    vi.setSystemTime(after(10 * DAY));
    start(after(10 * DAY));
    expect(loadOutcome.value).toBe('expired');
    updatePersonal('name', 'New person');
    expect(saveState.value).toBe('saving');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('saved');
    const saved = JSON.parse(storage.data.get(DOC_KEY)!);
    expect(saved.personal.name).toBe('New person');
    expect(Date.parse(saved.updatedAt)).toBe(after(10 * DAY).getTime());
  });

  it('with unavailable storage nothing is loaded, expired or claimed as saved', () => {
    const life = new FakeLifecycle();
    dispose = initStore({ storage: null, photoStore: createPhotoStore(photoFactory), lifecycle: { window: life, document: life }, now: after(30 * DAY) });
    expect(loadOutcome.value).toBe('unavailable');
    expect(saveState.value).toBe('unavailable');
  });
});
