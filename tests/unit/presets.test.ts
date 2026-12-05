/**
 * Phase 5 review: Q-P5-5 (standard religion/complexion presets follow the biodata language; text
 * typed under "Other" never changes) and Q-P5-4 (every entry that does not fit stays complete).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { OPTION_GROUPS, ambiguousPreset, displayChoice, presetOf, type OptionGroup } from '../../src/features/form/options';
import { buildContent, entriesById } from '../../src/features/preview/content';
import { chooseFit, entriesBeyond } from '../../src/features/preview/fit';
import { DOC_KEY, loadDocument } from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import { SCHEMA_VERSION, createEmptyDocument, type BiodataDocument, type Lang } from '../../src/state/schema';
import { AUTOSAVE_DELAY_MS, biodata, initStore, setChoice, setOutputLanguage, setUiLanguage } from '../../src/state/store';
import { FakeLifecycle, MemoryStorage } from './helpers';

const TODAY = new Date(2026, 11, 4);
const FIELD = { religions: 'religion', complexions: 'complexion' } as const;
const dict = { en, hi } as const;
const label = (g: OptionGroup, id: string, l: Lang) => (dict[l].form[g] as Record<string, string>)[id]!;

function printed(doc: BiodataDocument, row: 'religion' | 'complexion'): string | undefined {
  return buildContent(doc, TODAY).sections.flatMap((s) => s.rows).find((r) => r.id === row)?.value;
}

describe('the existing option lists are unchanged', () => {
  it('seven religions and five complexions', () => {
    expect(OPTION_GROUPS.religions).toEqual(['hindu', 'muslim', 'sikh', 'christian', 'jain', 'buddhist', 'parsi']);
    expect(OPTION_GROUPS.complexions).toEqual(['veryFair', 'fair', 'wheatish', 'wheatishBrown', 'dark']);
  });
});

const everyPreset = (Object.keys(OPTION_GROUPS) as OptionGroup[]).flatMap((g) => OPTION_GROUPS[g].map((id) => [g, id] as const));

describe('every preset picked from the list prints in the biodata language (Q-P5-5)', () => {
  it.each(everyPreset)('%s · %s, whichever language it was picked in', (group, id) => {
    for (const picked of ['en', 'hi'] as const) {
      for (const output of ['en', 'hi'] as const) {
        const d = createEmptyDocument(output, TODAY);
        const stored = label(group, id, picked);
        d.personal[FIELD[group]] = stored;
        d.personal[`${FIELD[group]}Choice`] = 'preset';
        expect(presetOf(group, stored, 'preset')).toBe(id);
        expect(printed(d, FIELD[group])).toBe(label(group, id, output));
        expect(d.personal[FIELD[group]], 'the stored value is never rewritten').toBe(stored);
      }
    }
  });
});

describe('text typed under "Other" is never translated', () => {
  const custom: [OptionGroup, string][] = [
    ['religions', 'Jewish'],
    ['religions', 'बहाई'],
    ['religions', 'Hindu'], // equals a preset, but the user typed it
    ['religions', 'हिन्दू'],
    ['religions', '  Spiritual,  not religious '],
    ['complexions', 'Olive'],
    ['complexions', 'Fair'],
    ['complexions', 'गेहुँआ'],
  ];
  it.each(custom)('%s · %j stays exactly so in both languages', (group, value) => {
    for (const output of ['en', 'hi'] as const) {
      const d = createEmptyDocument(output, TODAY);
      d.personal[FIELD[group]] = value;
      d.personal[`${FIELD[group]}Choice`] = 'custom';
      expect(displayChoice(group, value, 'custom', output)).toBe(value);
      expect(printed(d, FIELD[group])).toBe(value);
    }
  });

  it('never touches any other field', () => {
    const d = createEmptyDocument('hi', TODAY);
    d.personal.name = 'Fair';
    d.personal.occupation = 'Hindu';
    d.family.address = 'Dark';
    const rows = Object.fromEntries(buildContent(d, TODAY).sections.flatMap((s) => s.rows.map((r) => [r.id, r.value])));
    expect([rows.name, rows.occupation, rows.address]).toEqual(['Fair', 'Hindu', 'Dark']);
  });
});

/**
 * Drafts written by the Phase 4 release (commit 5b7c19d) hold only the text: picking "Hindu" and
 * typing "Hindu" under "Other" saved byte-identical documents. These tests pin that fact and the
 * safe behaviour: such values are printed as stored, never translated, never rewritten.
 */
describe('drafts saved before the choice record existed', () => {
  const oldDraft = (religion: string, complexion: string, out: Lang) => {
    const d = createEmptyDocument(out, TODAY);
    d.personal.religion = religion;
    d.personal.complexion = complexion;
    return d;
  };
  const restore = (d: BiodataDocument) => {
    const s = new MemoryStorage();
    const raw = JSON.stringify(d);
    s.data.set(DOC_KEY, raw);
    const result = loadDocument(s, TODAY);
    expect(result.status).toBe('restored');
    expect(s.data.get(DOC_KEY), 'loading rewrites nothing').toBe(raw);
    return (result as { doc: BiodataDocument }).doc;
  };

  it.each(everyPreset)('ambiguous %s · %s: printed as stored in both biodata languages', (group, id) => {
    for (const saved of ['en', 'hi'] as const) {
      const text = label(group, id, saved);
      for (const out of ['en', 'hi'] as const) {
        const d = restore(oldDraft(group === 'religions' ? text : '', group === 'complexions' ? text : '', out));
        expect(printed(d, FIELD[group])).toBe(text);
        expect(ambiguousPreset(group, text, undefined)).toBe(id);
        expect(presetOf(group, text, undefined), 'never claimed to be a preset').toBeNull();
        expect(Object.keys(d.personal).filter((k) => k.endsWith('Choice'))).toEqual([]);
      }
    }
  });

  it('custom values (anything that is not exactly a preset label) are preserved and not ambiguous', () => {
    for (const value of ['Jewish', 'Olive', 'hindu', 'HINDU', ' Hindu', 'Hindu ', 'Hinduism', 'Very Fair']) {
      const d = restore(oldDraft(value, '', 'hi'));
      expect(printed(d, 'religion')).toBe(value);
      expect(ambiguousPreset('religions', value, undefined), value).toBeNull();
    }
  });

  it('keeps schema version 1 (no migration) and ignores junk in the record', () => {
    expect(SCHEMA_VERSION).toBe(1);
    const junk = { ...oldDraft('Hindu', '', 'hi') };
    junk.personal = { ...junk.personal, religionChoice: 'yes' as never };
    const s = new MemoryStorage();
    s.data.set(DOC_KEY, JSON.stringify(junk));
    const d = (loadDocument(s, TODAY) as { doc: BiodataDocument }).doc;
    expect(d.personal.religionChoice).toBeUndefined();
    expect(printed(d, 'religion')).toBe('Hindu');
  });

  it('new records survive save and reload', () => {
    for (const source of ['preset', 'custom'] as const) {
      const d = oldDraft('Hindu', '', 'hi');
      d.personal.religionChoice = source;
      const back = restore(d);
      expect(back.personal.religionChoice).toBe(source);
      expect(printed(back, 'religion')).toBe(source === 'preset' ? 'हिन्दू' : 'Hindu');
    }
  });
});

describe('store', () => {
  let dispose: (() => void) | undefined;
  let storage: MemoryStorage;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(TODAY);
    storage = new MemoryStorage();
    const life = new FakeLifecycle();
    dispose = initStore({ storage, photoStore: createPhotoStore(new IDBFactory()), lifecycle: { window: life, document: life }, now: TODAY });
  });
  afterEach(() => {
    dispose?.();
    vi.useRealTimers();
  });

  it('changing either language never rewrites stored values or their record', () => {
    setUiLanguage('en');
    setChoice('religion', 'Hindu', 'preset');
    setChoice('complexion', 'Olive', 'custom');
    const stored = () => [biodata.value.personal.religion, biodata.value.personal.religionChoice, biodata.value.personal.complexion, biodata.value.personal.complexionChoice];
    for (const change of [() => setOutputLanguage('hi'), () => setUiLanguage('hi'), () => setOutputLanguage('en'), () => setUiLanguage('en')]) {
      change();
      expect(stored()).toEqual(['Hindu', 'preset', 'Olive', 'custom']);
    }
  });

  it('the header language never changes a filled biodata\'s language (Q-P5-6)', () => {
    setChoice('religion', 'Hindu', 'preset');
    expect(biodata.value.outputLanguage).toBe('en');
    setUiLanguage('hi');
    expect(biodata.value.outputLanguage).toBe('en');
  });

  it('the record follows the choice and is removed when the value is cleared', () => {
    const saved = () => {
      vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
      return JSON.parse(storage.data.get(DOC_KEY)!).personal;
    };
    setChoice('religion', 'Hindu', 'custom');
    expect(saved().religionChoice).toBe('custom');
    setChoice('religion', 'Sikh', 'preset');
    expect(saved().religionChoice).toBe('preset');
    setChoice('religion', '', undefined);
    expect('religionChoice' in saved()).toBe(false);
  });
});

describe('entries that do not fit stay complete (Q-P5-4)', () => {
  const long = Array.from({ length: 60 }, (_, i) => `पंक्ति ${i}  `).join('\n');

  it('fits at 11 pt, fits only after reduction, or overflows at 8.8 pt', () => {
    expect(chooseFit(() => 100, 200)).toEqual({ step: 1, overflow: false });
    expect(chooseFit((s) => 220 * s, 200)).toEqual({ step: 0.9, overflow: false });
    expect(chooseFit((s) => 400 * s, 200)).toEqual({ step: 0.8, overflow: true });
  });

  it('returns the whole value of every affected field, in page order, unmodified', () => {
    const d = createEmptyDocument('hi', TODAY);
    d.personal.name = 'Fits';
    d.family.motherOccupation = 'गृहिणी '.repeat(60);
    d.family.address = long;
    d.personal.contactNumber = '9876543210';
    const beyond = entriesBeyond([{ id: 'name', bottom: 10 }, { id: 'motherOccupation', bottom: 900 }, { id: 'contactNumber', bottom: 950 }, { id: 'address', bottom: 1500 }], 800);
    const cut = entriesById(buildContent(d, TODAY), beyond);
    expect(cut.map((r) => r.id)).toEqual(['motherOccupation', 'contactNumber', 'address']);
    expect(cut[0]!.value).toBe(d.family.motherOccupation);
    expect(cut[2]!.value).toBe(long);
    expect(d.family.address).toBe(long);
  });
});
