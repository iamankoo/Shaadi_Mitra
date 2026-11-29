/**
 * Upgrades saved documents from older schema versions to the current one.
 *
 * To change the schema: bump SCHEMA_VERSION in schema.ts and add an entry here keyed by the
 * version it upgrades FROM, e.g. `1: (doc) => ({ ...doc, schemaVersion: 2, newField: '' })`.
 * Each step must return a document at exactly `from + 1`.
 */
import { SCHEMA_VERSION } from './schema';
import { isObj } from './validate';

export type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;

/** No released versions precede v1 yet, so there are no migrations. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

export type MigrationResult =
  | { status: 'ok'; data: Record<string, unknown> }
  /** Saved by a newer app version: must not be overwritten by this (older) app. */
  | { status: 'too-new'; version: number }
  | { status: 'invalid' };

export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  current: number = SCHEMA_VERSION,
): MigrationResult {
  if (!isObj(raw)) return { status: 'invalid' };
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { status: 'invalid' };
  if (version > current) return { status: 'too-new', version };

  let doc = raw;
  for (let v = version; v < current; v++) {
    const step = migrations[v];
    if (!step) return { status: 'invalid' };
    try {
      doc = step(doc);
    } catch {
      return { status: 'invalid' };
    }
    if (!isObj(doc) || doc.schemaVersion !== v + 1) return { status: 'invalid' };
  }
  return { status: 'ok', data: doc };
}
