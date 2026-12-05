import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, createEmptyDocument, hasUserContent, type BiodataDocument } from '../../src/state/schema';
import { isValidIsoDate, sanitizeCustomization, sanitizeDocument, sanitizeHeight } from '../../src/state/validate';

function filledDoc(): BiodataDocument {
  const d = createEmptyDocument('hi', new Date('2026-11-30T10:00:00Z'));
  d.personal = {
    name: 'राहुल शर्मा',
    gender: 'male',
    dateOfBirth: '1998-02-14',
    religion: 'हिन्दू',
    height: { feet: 5, inches: 9 },
    complexion: 'Fair',
    education: 'B.Tech (IIT Delhi)',
    occupation: 'Software Engineer',
    contactNumber: '+91 98765 43210',
    hasPhoto: true,
  };
  d.family = {
    fatherName: 'श्री रामप्रसाद शर्मा',
    fatherOccupation: 'Retired Teacher',
    motherName: 'श्रीमती सुनीता शर्मा',
    motherOccupation: 'Homemaker',
    sisters: '1 (विवाहित)',
    brothers: '0',
    familyContactNumber: '9876500000',
    address: '12, MG Road,\nJaipur, Rajasthan 302001',
  };
  d.photoCrop = { x: 0.5, y: 0.4, zoom: 1.3 };
  d.templateId = 'template-4';
  d.customization = {
    fontScale: 1.1,
    styles: { heading: { color: '#d6933c', bold: true, align: 'center' } },
    hiddenFields: ['complexion'],
    sectionOrder: ['family', 'personal', 'contact'],
    labelOverrides: { title: { hi: 'परिचय पत्र' } },
    photoFrame: { xMm: 150, yMm: 40, widthMm: 40, heightMm: 50 },
  };
  return d;
}

describe('createEmptyDocument', () => {
  it('creates a current-version document with every locked field empty', () => {
    const d = createEmptyDocument('en');
    expect(d.schemaVersion).toBe(SCHEMA_VERSION);
    expect(d.templateId).toBe('template-1');
    expect(d.customization).toEqual({});
    expect(Object.keys(d.personal).sort()).toEqual(
      ['name', 'gender', 'dateOfBirth', 'religion', 'height', 'complexion', 'education', 'occupation', 'contactNumber', 'hasPhoto'].sort(),
    );
    expect(Object.keys(d.family).sort()).toEqual(
      ['fatherName', 'fatherOccupation', 'motherName', 'motherOccupation', 'sisters', 'brothers', 'familyContactNumber', 'address'].sort(),
    );
    expect(hasUserContent(d)).toBe(false);
  });
});

describe('hasUserContent', () => {
  it('ignores whitespace-only values', () => {
    const d = createEmptyDocument();
    d.personal.name = '   ';
    expect(hasUserContent(d)).toBe(false);
  });
  it.each([
    ['name', (d: BiodataDocument) => (d.personal.name = 'A')],
    ['address', (d: BiodataDocument) => (d.family.address = 'Jaipur')],
    ['height', (d: BiodataDocument) => (d.personal.height = { feet: 5, inches: 0 })],
    ['photo', (d: BiodataDocument) => (d.personal.hasPhoto = true)],
  ])('detects %s', (_, fill) => {
    const d = createEmptyDocument();
    fill(d);
    expect(hasUserContent(d)).toBe(true);
  });
});

describe('sanitizeDocument', () => {
  it('round-trips a valid document unchanged (values preserved exactly, D4)', () => {
    const d = filledDoc();
    expect(sanitizeDocument(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });

  it('rejects non-documents', () => {
    for (const v of [null, 42, 'x', [], {}, { schemaVersion: 1 }, { schemaVersion: 2, personal: {} }]) {
      expect(sanitizeDocument(v)).toBeNull();
    }
  });

  it('replaces wrongly-typed fields with defaults instead of failing', () => {
    const raw = JSON.parse(JSON.stringify(filledDoc())) as Record<string, any>;
    raw.personal.name = 42;
    raw.personal.gender = 'other';
    raw.personal.dateOfBirth = '1998-02-30';
    raw.personal.hasPhoto = 'yes';
    raw.family.address = { evil: true };
    raw.templateId = 'classic';
    raw.outputLanguage = 'fr';
    raw.photoCrop = { x: 2, y: 0.5, zoom: 1 };
    raw.unknownTopLevel = 'dropped';
    const d = sanitizeDocument(raw)!;
    expect(d.personal.name).toBe('');
    expect(d.personal.gender).toBe('');
    expect(d.personal.dateOfBirth).toBe('');
    expect(d.personal.hasPhoto).toBe(false);
    expect(d.family.address).toBe('');
    expect(d.templateId).toBe('template-1');
    expect(d.outputLanguage).toBe('en');
    expect(d.photoCrop).toBeNull();
    expect('unknownTopLevel' in d).toBe(false);
    expect(d.family.fatherName).toBe('श्री रामप्रसाद शर्मा');
  });

  it('keeps markup-like text verbatim (it is rendered as text, never as HTML)', () => {
    const raw = JSON.parse(JSON.stringify(filledDoc()));
    raw.personal.name = '<img src=x onerror=alert(1)>';
    expect(sanitizeDocument(raw)!.personal.name).toBe('<img src=x onerror=alert(1)>');
  });

  it('never shortens saved text, however long', () => {
    const d = filledDoc();
    const long = (c: string) => `${c.repeat(10_000)} END`;
    for (const k of ['name', 'religion', 'complexion', 'education', 'occupation', 'contactNumber'] as const) d.personal[k] = long(k[0]!);
    for (const k of Object.keys(d.family) as (keyof typeof d.family)[]) d.family[k] = long('क');
    d.customization = { labelOverrides: { title: { en: long('t'), hi: long('प') } } };
    expect(sanitizeDocument(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
});

describe('sanitizeHeight', () => {
  it.each([
    [{ feet: 5, inches: 8 }, { feet: 5, inches: 8 }],
    [{ feet: 5, inches: null }, { feet: 5, inches: 0 }],
    [{ feet: 2, inches: 5 }, { feet: null, inches: null }],
    [{ feet: 9, inches: 0 }, { feet: null, inches: null }],
    [{ feet: 5, inches: 12 }, { feet: 5, inches: 0 }],
    [{ feet: 5.5, inches: 0 }, { feet: null, inches: null }],
    ['5ft', { feet: null, inches: null }],
  ])('%j → %j', (input, expected) => {
    expect(sanitizeHeight(input)).toEqual(expected);
  });
});

describe('sanitizeCustomization', () => {
  it('drops invalid values and keeps valid ones', () => {
    const c = sanitizeCustomization({
      fontScale: 5,
      styles: { heading: { color: 'red', fontSizePt: 14, align: 'justify' }, bogus: { bold: true } },
      spacing: { lineHeight: 1.4, sectionGapMm: -3 },
      hiddenFields: ['name', 'name', 'gotra'],
      hiddenSections: ['family'],
      sectionOrder: ['family', 'personal'], // not a full permutation
      labelOverrides: { name: { en: 'Full Name', hi: 7 }, notAField: { en: 'x' } },
      photoFrame: { xMm: 10, yMm: 10, widthMm: 5, heightMm: 50 },
    });
    expect(c).toEqual({
      styles: { heading: { fontSizePt: 14 } },
      spacing: { lineHeight: 1.4 },
      hiddenFields: ['name'],
      hiddenSections: ['family'],
      labelOverrides: { name: { en: 'Full Name' } },
    });
  });

  it('returns {} (original design) for garbage', () => {
    expect(sanitizeCustomization('x')).toEqual({});
    expect(sanitizeCustomization({ styles: { heading: {} } })).toEqual({});
  });
});

describe('isValidIsoDate', () => {
  it.each([
    ['2000-02-29', true],
    ['1900-02-29', false],
    ['2023-02-29', false],
    ['2023-13-01', false],
    ['2023-1-01', false],
    ['', false],
    ['2023-04-31', false],
    ['1999-12-31', true],
  ])('%s → %s', (v, ok) => {
    expect(isValidIsoDate(v)).toBe(ok);
  });
});
