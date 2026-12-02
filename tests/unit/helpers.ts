import type { KeyValueStorage } from '../../src/storage/local';

/** In-memory Web Storage stand-in with switchable failure modes. */
export class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  failWith: 'quota' | 'security' | null = null;

  getItem(key: string): string | null {
    if (this.failWith === 'security') throw new DOMException('denied', 'SecurityError');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWith === 'quota') throw new DOMException('full', 'QuotaExceededError');
    if (this.failWith === 'security') throw new DOMException('denied', 'SecurityError');
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/** Minimal event target for page-lifecycle tests. */
export class FakeLifecycle {
  visibilityState: DocumentVisibilityState = 'visible';
  private listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, fn: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: () => void): void {
    this.listeners.get(type)?.delete(fn);
  }
  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
  dispatch(type: string): void {
    for (const fn of this.listeners.get(type) ?? []) fn();
  }
}
