/**
 * IndexedDB storage for the user's photo (kept out of localStorage: no base64 bloat and no
 * ~5 MB cap). The photo is stored as an ArrayBuffer + MIME type rather than a Blob, which is
 * the most portable form across browsers' IndexedDB implementations.
 * Stays on the device only (owner decision D8).
 */

const DB_NAME = 'shaadi-mitra';
const DB_VERSION = 1;
const STORE = 'photos';
const KEY = 'original';

interface StoredPhoto {
  type: string;
  data: ArrayBuffer;
  savedAt: string;
}

export class PhotoStoreUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('Photo storage (IndexedDB) is unavailable', { cause });
    this.name = 'PhotoStoreUnavailableError';
  }
}

export interface PhotoStore {
  save(photo: Blob): Promise<void>;
  load(): Promise<Blob | null>;
  remove(): Promise<void>;
}

/** Creates a store backed by the given IndexedDB factory (defaults to the browser's). */
export function createPhotoStore(factory: IDBFactory | undefined = globalThis.indexedDB): PhotoStore {
  let dbPromise: Promise<IDBDatabase> | null = null;

  const open = (): Promise<IDBDatabase> => {
    if (!factory) return Promise.reject(new PhotoStoreUnavailableError());
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      let req: IDBOpenDBRequest;
      try {
        req = factory.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(new PhotoStoreUnavailableError(err));
        return;
      }
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => {
        const db = req.result;
        // Another tab upgraded the schema: close so it can proceed; reopen lazily next time.
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => reject(new PhotoStoreUnavailableError(req.error));
      req.onblocked = () => reject(new PhotoStoreUnavailableError('blocked'));
    }).catch((err: unknown) => {
      dbPromise = null;
      throw err;
    });
    return dbPromise;
  };

  const run = async <T>(mode: IDBTransactionMode, body: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = body(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
  };

  return {
    async save(photo) {
      const record: StoredPhoto = { type: photo.type, data: await photo.arrayBuffer(), savedAt: new Date().toISOString() };
      await run('readwrite', (s) => s.put(record, KEY));
    },
    async load() {
      const record = (await run('readonly', (s) => s.get(KEY))) as StoredPhoto | undefined;
      if (!record || !(record.data instanceof ArrayBuffer) || typeof record.type !== 'string') return null;
      return new Blob([record.data], { type: record.type });
    },
    async remove() {
      await run('readwrite', (s) => s.delete(KEY));
    },
  };
}
