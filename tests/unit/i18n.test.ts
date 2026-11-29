import { describe, expect, it } from 'vitest';
import { dictionaries, format, htmlLang } from '../../src/i18n';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { FIELD_IDS, SECTION_IDS, TEMPLATE_IDS } from '../../src/state/schema';

/** Flattens a nested dictionary to dotted keys → values. */
function flatten(obj: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null) for (const [k2, v2] of flatten(v, key)) out.set(k2, v2);
    else out.set(key, v);
  }
  return out;
}

// Keys whose value is legitimately empty in one language because the hero sentence is
// structured differently in Hindi and English.
const MAY_BE_EMPTY = new Set(['home.heroEyebrow', 'home.heroBefore', 'home.heroAfter']);
const DEVANAGARI = /[ऀ-ॿ]/;

describe('i18n dictionaries', () => {
  const enKeys = flatten(en);
  const hiKeys = flatten(hi);

  it('Hindi has every English key and no extra keys', () => {
    expect([...hiKeys.keys()].sort()).toEqual([...enKeys.keys()].sort());
  });

  it('every value is a string, non-empty unless explicitly allowed', () => {
    for (const [name, dict] of [['en', enKeys], ['hi', hiKeys]] as const) {
      for (const [key, value] of dict) {
        expect(typeof value, `${name}:${key}`).toBe('string');
        if (!MAY_BE_EMPTY.has(key)) expect((value as string).trim(), `${name}:${key}`).not.toBe('');
      }
    }
  });

  it('Hindi strings are actually Hindi (except brand/abbreviation/self-name entries)', () => {
    const allowedLatin = new Set(['language.english']);
    for (const [key, value] of hiKeys) {
      if (allowedLatin.has(key) || (value as string) === '') continue;
      expect(DEVANAGARI.test(value as string), `hi:${key} = ${String(value)}`).toBe(true);
    }
  });

  it('has a label for every biodata field and section', () => {
    for (const d of [en, hi]) {
      for (const f of FIELD_IDS) expect(d.biodata.fields[f]).toBeTruthy();
      for (const s of SECTION_IDS) expect(d.biodata.sections[s]).toBeTruthy();
    }
  });

  it('uses the owner-approved template names (D19)', () => {
    expect(TEMPLATE_IDS.map((id) => en.templates[id].name)).toEqual([
      'Shubh Aarambh',
      'Royal Maroon',
      'Royal Dark Plain',
      'Royal Dark Traditional',
    ]);
    expect(TEMPLATE_IDS.map((id) => hi.templates[id].name)).toEqual([
      'शुभ आरंभ',
      'रॉयल मरून',
      'रॉयल डार्क सादा',
      'रॉयल डार्क पारंपरिक',
    ]);
  });

  it('never mentions login or sign-up (D1)', () => {
    for (const dict of [enKeys, hiKeys]) {
      for (const [key, value] of dict) {
        if (key.startsWith('home.privacyNote')) continue; // "No login" is a privacy statement
        expect(String(value)).not.toMatch(/log\s?in|sign\s?up|लॉगिन|साइन अप/i);
      }
    }
  });

  it('exposes both dictionaries and html lang tags', () => {
    expect(dictionaries.en).toBe(en);
    expect(dictionaries.hi).toBe(hi);
    expect(htmlLang).toEqual({ en: 'en-IN', hi: 'hi-IN' });
  });
});

describe('format', () => {
  it('substitutes placeholders', () => {
    expect(format(en.biodata.ageYears, { age: 27 })).toBe('27 years');
    expect(format(hi.biodata.ageYears, { age: 27 })).toBe('27 वर्ष');
  });
  it('leaves unknown placeholders intact', () => {
    expect(format('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});
