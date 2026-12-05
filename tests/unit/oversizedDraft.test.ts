import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '../../src/state/schema';
import { AUTOSAVE_DELAY_MS, biodata, initStore, setOutputLanguage, setTemplate, setUiLanguage, updatePersonal } from '../../src/state/store';
import { DOC_KEY, loadDocument } from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import { buildContent, entriesById } from '../../src/features/preview/content';
import { FakeLifecycle, MemoryStorage } from './helpers';

const NOW = new Date('2026-12-05T10:00:00Z');

/** A draft whose texts are longer than the form allows to be typed (and than older loaders kept). */
function oversized() {
  const d = createEmptyDocument('en', NOW);
  d.personal.name = `Asha ${'n'.repeat(700)} END`;
  d.personal.religion = `${'र'.repeat(600)} END`;
  d.personal.religionChoice = 'custom';
  d.personal.education = `${'e'.repeat(5_000)} END`;
  d.personal.contactNumber = `${'9'.repeat(80)} END`;
  d.family.motherOccupation = `${'m'.repeat(900)} END`;
  d.family.familyContactNumber = `${'8'.repeat(45)} END`;
  d.family.address = Array.from({ length: 300 }, (_, i) => `Line ${i}  `).join('\n');
  return d;
}

describe('oversized saved drafts are preserved', () => {
  let dispose: (() => void) | undefined;
  let storage: MemoryStorage;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    storage = new MemoryStorage();
    storage.setItem(DOC_KEY, JSON.stringify(oversized()));
  });
  afterEach(() => {
    dispose?.();
    vi.useRealTimers();
  });

  const start = () => {
    const life = new FakeLifecycle();
    dispose = initStore({ storage, photoStore: createPhotoStore(new IDBFactory()), lifecycle: { window: life, document: life }, now: NOW });
  };
  const saved = () => JSON.parse(storage.data.get(DOC_KEY)!) as ReturnType<typeof oversized>;

  it('loads every character and leaves the stored copy untouched', () => {
    const raw = storage.data.get(DOC_KEY);
    const result = loadDocument(storage, NOW);
    expect(result.status).toBe('restored');
    expect(result.status === 'restored' && result.doc).toEqual(oversized());
    expect(storage.data.get(DOC_KEY)).toBe(raw);
  });

  it('keeps every character through later autosaves and a restart', () => {
    start();
    updatePersonal('occupation', 'Engineer');
    setTemplate('template-3');
    setOutputLanguage('hi');
    setUiLanguage('hi');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    const expected = oversized();
    for (const doc of [saved(), (dispose!(), start(), biodata.value)]) {
      expect(doc.personal).toEqual({ ...expected.personal, occupation: 'Engineer' });
      expect(doc.family).toEqual(expected.family);
    }
  });

  it('gives the preview and the overflow list the complete values', () => {
    start();
    const cut = entriesById(buildContent(biodata.value, NOW), ['name', 'education', 'address']);
    expect(cut.map((r) => r.value)).toEqual([oversized().personal.name, oversized().personal.education, oversized().family.address]);
  });
});
