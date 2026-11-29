import { describe, expect, it } from 'vitest';
import { MIGRATIONS, migrate, type Migration } from '../../src/state/migrations';
import { SCHEMA_VERSION, createEmptyDocument } from '../../src/state/schema';

describe('migrate (current app)', () => {
  it('passes a current-version document through', () => {
    const doc = createEmptyDocument();
    expect(migrate(JSON.parse(JSON.stringify(doc)))).toEqual({ status: 'ok', data: JSON.parse(JSON.stringify(doc)) });
  });

  it('flags data saved by a newer app version so it is not overwritten', () => {
    expect(migrate({ schemaVersion: SCHEMA_VERSION + 1 })).toEqual({ status: 'too-new', version: SCHEMA_VERSION + 1 });
  });

  it.each([null, 'x', [], {}, { schemaVersion: '1' }, { schemaVersion: 0 }, { schemaVersion: 1.5 }])('rejects %j', (raw) => {
    expect(migrate(raw)).toEqual({ status: 'invalid' });
  });

  it('has a migration step for every version below the current one', () => {
    for (let v = 1; v < SCHEMA_VERSION; v++) expect(MIGRATIONS[v], `missing migration from v${v}`).toBeTypeOf('function');
  });
});

// No released versions precede v1, so the pipeline is exercised with a synthetic chain
// (v1 → v2 → v3) to prove future migrations run in order and are validated.
describe('migrate (pipeline with synthetic future versions)', () => {
  const chain: Record<number, Migration> = {
    1: (d) => ({ ...d, schemaVersion: 2, renamed: d.old, old: undefined }),
    2: (d) => ({ ...d, schemaVersion: 3, added: 'default' }),
  };

  it('applies each step in order', () => {
    const result = migrate({ schemaVersion: 1, old: 'value' }, chain, 3);
    expect(result).toEqual({ status: 'ok', data: { schemaVersion: 3, renamed: 'value', old: undefined, added: 'default' } });
  });

  it('starts from the saved version', () => {
    expect(migrate({ schemaVersion: 2, keep: 1 }, chain, 3)).toEqual({ status: 'ok', data: { schemaVersion: 3, keep: 1, added: 'default' } });
  });

  it('fails safely when a step is missing, throws, or produces the wrong version', () => {
    expect(migrate({ schemaVersion: 1 }, { 1: chain[1]! }, 3)).toEqual({ status: 'invalid' });
    expect(migrate({ schemaVersion: 1 }, { 1: () => { throw new Error('boom'); } }, 2)).toEqual({ status: 'invalid' });
    expect(migrate({ schemaVersion: 1 }, { 1: (d) => ({ ...d, schemaVersion: 5 }) }, 2)).toEqual({ status: 'invalid' });
  });
});
