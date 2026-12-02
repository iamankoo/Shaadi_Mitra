/** Phase 4: autosave timing, page-lifecycle flushes, save-state feedback and failure recovery. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { DOC_KEY } from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import {
  AUTOSAVE_DELAY_MS,
  biodata,
  flushAutosave,
  initStore,
  saveState,
  startOver,
  storageStatus,
  updateFamily,
  updatePersonal,
} from '../../src/state/store';
import { FakeLifecycle, MemoryStorage } from './helpers';

let dispose: (() => void) | undefined;
let storage: MemoryStorage;
let lifecycle: FakeLifecycle;

function start(s: MemoryStorage | null = storage, life: FakeLifecycle = (lifecycle = new FakeLifecycle())) {
  dispose = initStore({
    storage: s,
    photoStore: createPhotoStore(new IDBFactory()),
    lifecycle: { window: life, document: life },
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

describe('autosave debounce', () => {
  it('waits for typing to pause, then writes once with the latest value', () => {
    start();
    const set = vi.spyOn(storage, 'setItem');
    for (const v of ['R', 'Ra', 'Rah', 'Rahu', 'Rahul']) {
      updatePersonal('name', v);
      vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 50); // keeps typing before the delay ends
    }
    expect(set).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60);
    expect(set).toHaveBeenCalledTimes(1);
    expect(saved().personal.name).toBe('Rahul');
  });

  it('rapid changes to different fields are all kept', () => {
    start();
    updatePersonal('name', 'Priya');
    updatePersonal('height', { feet: 5, inches: 4 });
    updateFamily('address', 'Jaipur');
    updateFamily('sisters', '0');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saved().personal.name).toBe('Priya');
    expect(saved().personal.height).toEqual({ feet: 5, inches: 4 });
    expect(saved().family.address).toBe('Jaipur');
    expect(saved().family.sisters).toBe('0');
  });
});

describe('save-state feedback', () => {
  it('idle → saving → saved, and never "saved" before the write happens', () => {
    start();
    expect(saveState.value).toBe('idle');
    updatePersonal('name', 'A');
    expect(saveState.value).toBe('saving');
    expect(storage.data.has(DOC_KEY)).toBe(false);
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('saved');
    expect(saved().personal.name).toBe('A');
  });

  it('a restored draft starts as saved', () => {
    start();
    updatePersonal('name', 'A');
    dispose!();
    start();
    expect(saveState.value).toBe('saved');
  });

  it('with no usable storage it says so and never claims saved', () => {
    start(null);
    expect(saveState.value).toBe('unavailable');
    updatePersonal('name', 'A');
    expect(saveState.value).toBe('unavailable');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('unavailable');
    expect(biodata.value.personal.name).toBe('A'); // the form still works in memory
  });

  it('a failed write reports failure, then recovers on the next change', () => {
    start();
    storage.failWith = 'quota';
    updatePersonal('name', 'A');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('failed');
    expect(storage.data.has(DOC_KEY)).toBe(false);

    storage.failWith = null;
    updatePersonal('name', 'AB');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('saved');
    expect(saved().personal.name).toBe('AB');
  });

  it('a non-quota write error (e.g. blocked storage) is retried on the next change too', () => {
    start();
    storage.failWith = 'security';
    updatePersonal('name', 'A');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('unavailable');
    expect(storageStatus.value).toBe('unavailable');

    storage.failWith = null;
    updatePersonal('name', 'AB');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saveState.value).toBe('saved');
    expect(storageStatus.value).toBe('ok');
    expect(saved().personal.name).toBe('AB');
  });

  it('data from a newer app version is never overwritten and is reported as not saved', () => {
    storage.data.set(DOC_KEY, JSON.stringify({ schemaVersion: 999 }));
    start();
    updatePersonal('name', 'A');
    expect(saveState.value).toBe('failed');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(storage.data.get(DOC_KEY)).toBe(JSON.stringify({ schemaVersion: 999 }));
  });
});

describe('pagehide / visibility flush', () => {
  it('pagehide writes the pending (latest) state immediately', () => {
    start();
    updatePersonal('name', 'Typing…');
    updatePersonal('name', 'Typing… done');
    expect(storage.data.has(DOC_KEY)).toBe(false);
    lifecycle.dispatch('pagehide');
    expect(saved().personal.name).toBe('Typing… done');
    expect(saveState.value).toBe('saved');
    // The debounce timer must not write a second time.
    const set = vi.spyOn(storage, 'setItem');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS * 2);
    expect(set).not.toHaveBeenCalled();
  });

  it('flushes when the tab goes to the background (mobile app switch)', () => {
    start();
    updateFamily('address', 'Jaipur');
    lifecycle.visibilityState = 'hidden';
    lifecycle.dispatch('visibilitychange');
    expect(saved().family.address).toBe('Jaipur');
  });

  it('with nothing pending, pagehide writes nothing', () => {
    start();
    const set = vi.spyOn(storage, 'setItem');
    lifecycle.dispatch('pagehide');
    expect(set).not.toHaveBeenCalled();
  });

  it('registers one listener per event, and calling initStore again does not stack more', () => {
    start();
    expect(lifecycle.listenerCount('pagehide')).toBe(1);
    expect(lifecycle.listenerCount('visibilitychange')).toBe(1);
    const first = lifecycle;
    // A second initStore (e.g. hot reload) removes the first one's listeners and flushes it.
    updatePersonal('name', 'before reload');
    const second = new FakeLifecycle();
    start(storage, second);
    expect(first.listenerCount('pagehide')).toBe(0);
    expect(first.listenerCount('visibilitychange')).toBe(0);
    expect(second.listenerCount('pagehide')).toBe(1);
    expect(saved().personal.name).toBe('before reload');
  });

  it('removes its listeners when disposed', () => {
    start();
    dispose!();
    dispose = undefined;
    expect(lifecycle.listenerCount('pagehide')).toBe(0);
    expect(lifecycle.listenerCount('visibilitychange')).toBe(0);
  });
});

describe('start over', () => {
  it('clears the saved draft and the form, and does not resurrect it later', async () => {
    vi.useRealTimers(); // IndexedDB (photo removal) needs real timers
    start();
    updatePersonal('name', 'Rahul');
    flushAutosave();
    expect(saved().personal.name).toBe('Rahul');

    updatePersonal('name', 'Rahul S'); // pending, not yet written
    await startOver();
    expect(storage.data.has(DOC_KEY)).toBe(false);
    expect(biodata.value.personal.name).toBe('');
    expect(saveState.value).toBe('idle');
    await new Promise((r) => setTimeout(r, AUTOSAVE_DELAY_MS + 100));
    expect(storage.data.has(DOC_KEY)).toBe(false); // nothing is written back after erasing
  });
});
