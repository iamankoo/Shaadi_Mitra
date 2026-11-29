import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  DOC_KEY,
  PREFS_KEY,
  clearDocument,
  loadDocument,
  loadPrefs,
  saveDocument,
  savePrefs,
} from '../../src/storage/local';
import { PhotoStoreUnavailableError, createPhotoStore } from '../../src/storage/photoStore';
import { SCHEMA_VERSION, createEmptyDocument } from '../../src/state/schema';
import { MemoryStorage } from './helpers';

describe('document storage (localStorage)', () => {
  it('round-trips a document, including Hindi text', () => {
    const s = new MemoryStorage();
    const doc = createEmptyDocument('hi');
    doc.personal.name = 'अदिति त्रिपाठी';
    doc.family.address = 'क्षेत्र १२, लखनऊ';
    expect(saveDocument(s, doc)).toBe('ok');
    expect(loadDocument(s)).toEqual({ status: 'restored', doc });
  });

  it('reports empty when nothing is saved', () => {
    expect(loadDocument(new MemoryStorage())).toEqual({ status: 'empty' });
  });

  it('discards unparseable JSON and reports corrupt', () => {
    const s = new MemoryStorage();
    s.data.set(DOC_KEY, '{not json');
    expect(loadDocument(s)).toEqual({ status: 'corrupt' });
    expect(s.data.has(DOC_KEY)).toBe(false);
  });

  it('discards a non-document and reports corrupt', () => {
    const s = new MemoryStorage();
    s.data.set(DOC_KEY, JSON.stringify({ hello: 'world' }));
    expect(loadDocument(s)).toEqual({ status: 'corrupt' });
    expect(s.data.has(DOC_KEY)).toBe(false);
  });

  it('leaves data from a newer app version untouched', () => {
    const s = new MemoryStorage();
    const future = JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, personal: {} });
    s.data.set(DOC_KEY, future);
    expect(loadDocument(s)).toEqual({ status: 'too-new' });
    expect(s.data.get(DOC_KEY)).toBe(future);
  });

  it('reports unavailable / quota instead of throwing', () => {
    expect(loadDocument(null)).toEqual({ status: 'unavailable' });
    expect(saveDocument(null, createEmptyDocument())).toBe('unavailable');

    const blocked = new MemoryStorage();
    blocked.failWith = 'security';
    expect(loadDocument(blocked)).toEqual({ status: 'unavailable' });
    expect(saveDocument(blocked, createEmptyDocument())).toBe('unavailable');

    const full = new MemoryStorage();
    full.failWith = 'quota';
    expect(saveDocument(full, createEmptyDocument())).toBe('quota');
  });

  it('clears the document', () => {
    const s = new MemoryStorage();
    saveDocument(s, createEmptyDocument());
    clearDocument(s);
    expect(s.data.has(DOC_KEY)).toBe(false);
  });
});

describe('preferences', () => {
  it('round-trips the UI language', () => {
    const s = new MemoryStorage();
    expect(loadPrefs(s)).toEqual({});
    savePrefs(s, { uiLanguage: 'hi' });
    expect(loadPrefs(s)).toEqual({ uiLanguage: 'hi' });
  });

  it('ignores invalid preference data', () => {
    const s = new MemoryStorage();
    for (const bad of ['nope', '[]', JSON.stringify({ uiLanguage: 'fr' })]) {
      s.data.set(PREFS_KEY, bad);
      expect(loadPrefs(s)).toEqual({});
    }
    expect(loadPrefs(null)).toEqual({});
  });
});

describe('photo storage (IndexedDB)', () => {
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);

  it('saves, loads and removes a photo byte-for-byte', async () => {
    const store = createPhotoStore(new IDBFactory());
    expect(await store.load()).toBeNull();
    await store.save(new Blob([jpegBytes], { type: 'image/jpeg' }));
    const loaded = await store.load();
    expect(loaded?.type).toBe('image/jpeg');
    expect(new Uint8Array(await loaded!.arrayBuffer())).toEqual(jpegBytes);
    await store.remove();
    expect(await store.load()).toBeNull();
  });

  it('persists across store instances (same database, like a page reload)', async () => {
    const factory = new IDBFactory();
    await createPhotoStore(factory).save(new Blob([jpegBytes], { type: 'image/png' }));
    const reopened = await createPhotoStore(factory).load();
    expect(reopened?.type).toBe('image/png');
    expect(reopened?.size).toBe(jpegBytes.length);
  });

  it('replaces the previous photo', async () => {
    const store = createPhotoStore(new IDBFactory());
    await store.save(new Blob([new Uint8Array([1])], { type: 'image/jpeg' }));
    await store.save(new Blob([new Uint8Array([2, 2])], { type: 'image/webp' }));
    const loaded = await store.load();
    expect(loaded?.type).toBe('image/webp');
    expect(loaded?.size).toBe(2);
  });

  it('rejects with a typed error when IndexedDB is unavailable', async () => {
    const store = createPhotoStore(undefined);
    await expect(store.load()).rejects.toBeInstanceOf(PhotoStoreUnavailableError);
    await expect(store.save(new Blob(['x']))).rejects.toBeInstanceOf(PhotoStoreUnavailableError);
  });
});
