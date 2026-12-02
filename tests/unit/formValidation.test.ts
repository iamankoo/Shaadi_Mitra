import { describe, expect, it } from 'vitest';
import {
  FAMILY_ORDER,
  PERSONAL_ORDER,
  firstInvalid,
  oldestDobIso,
  phoneDigits,
  todayIso,
  toAsciiDigits,
  validateAddress,
  validateDob,
  validateFamily,
  validateHeight,
  validateName,
  validatePersonal,
  validatePhone,
  validateSiblings,
} from '../../src/state/formValidation';
import { createEmptyDocument } from '../../src/state/schema';
import { ageFromDob } from '../../src/utils/age';
import { dictionaries } from '../../src/i18n';
import { matchOption, optionLabel, OPTION_GROUPS } from '../../src/features/form/options';

const TODAY = new Date(2026, 11, 2); // 2 Dec 2026 (local)

describe('validatePhone — Indian 10-digit numbers, optional +91', () => {
  it.each([
    '9876543210',
    '+919876543210',
    '+91 9876543210',
    '+91-9876543210',
    '98765 43210',
    '98765-43210',
    ' 9876543210 ',
    '+91 98765 43210',
    '०९८७६५४३२१', // Devanagari digits: 10 digits
  ])('accepts %s', (v) => expect(validatePhone(v, true)).toBeNull());

  it.each([
    '987654321', // 9 digits
    '98765432101', // 11 digits
    '+91987654321',
    '+9198765432101',
    '09876543210', // leading 0 makes 11 digits
    '919876543210', // 91 without + is 12 digits
    '+92 9876543210', // other country code
    'abcdefghij',
    '98765x3210',
    '+91',
    '--9876543210',
    '9876543210-',
  ])('rejects %s', (v) => expect(validatePhone(v, true)).toBe('phoneInvalid'));

  it('empty is required or fine depending on the field', () => {
    expect(validatePhone('', true)).toBe('required');
    expect(validatePhone('   ', true)).toBe('required');
    expect(validatePhone('', false)).toBeNull();
    expect(validatePhone('12', false)).toBe('phoneInvalid');
  });

  it('phoneDigits strips +91 and separators', () => {
    expect(phoneDigits('+91 98765-43210')).toBe('9876543210');
    expect(phoneDigits('9876543210')).toBe('9876543210');
  });

  it('converts Devanagari digits', () => {
    expect(toAsciiDigits('०१२३४५६७८९ abc')).toBe('0123456789 abc');
  });
});

describe('validateDob', () => {
  it('requires a date', () => expect(validateDob('', TODAY)).toBe('required'));

  it('rejects malformed and impossible dates', () => {
    expect(validateDob('31-12-1995', TODAY)).toBe('dobInvalid');
    expect(validateDob('1995-02-30', TODAY)).toBe('dobInvalid');
    expect(validateDob('1995-13-01', TODAY)).toBe('dobInvalid');
  });

  it('rejects a date in the future (including tomorrow)', () => {
    expect(validateDob('2026-12-03', TODAY)).toBe('dobFuture');
    expect(validateDob('2030-01-01', TODAY)).toBe('dobFuture');
  });

  it('rejects someone under 18, accepts exactly 18 today', () => {
    expect(validateDob('2026-12-02', TODAY)).toBe('dobTooYoung'); // born today
    expect(validateDob('2010-01-01', TODAY)).toBe('dobTooYoung'); // 16
    expect(validateDob('2008-12-03', TODAY)).toBe('dobTooYoung'); // turns 18 tomorrow
    expect(validateDob('2008-12-02', TODAY)).toBeNull(); // 18 today
  });

  it('rejects ages over 100', () => {
    expect(validateDob('1926-12-02', TODAY)).toBeNull(); // exactly 100
    expect(validateDob('1925-12-03', TODAY)).toBeNull(); // 100, turns 101 tomorrow
    expect(validateDob('1925-12-02', TODAY)).toBe('dobTooOld'); // 101 today
    expect(validateDob('1900-01-01', TODAY)).toBe('dobTooOld');
  });

  it('accepts a valid date and the derived age matches', () => {
    expect(validateDob('1996-05-15', TODAY)).toBeNull();
    expect(ageFromDob('1996-05-15', TODAY)).toBe(30);
    expect(ageFromDob('1996-12-02', TODAY)).toBe(30);
    expect(ageFromDob('1996-12-03', TODAY)).toBe(29);
    expect(ageFromDob('2030-01-01', TODAY)).toBeNull(); // no age for the future
  });

  it('date input bounds follow the same rules', () => {
    expect(todayIso(TODAY)).toBe('2026-12-02');
    expect(oldestDobIso(TODAY) < '1926-12-02').toBe(true);
  });
});

describe('validateHeight', () => {
  it('requires feet; inches are optional', () => {
    expect(validateHeight({ feet: null, inches: null })).toBe('heightRequired');
    expect(validateHeight({ feet: 5, inches: null })).toBeNull();
    expect(validateHeight({ feet: 5, inches: 0 })).toBeNull();
    expect(validateHeight({ feet: 5, inches: 11 })).toBeNull();
  });

  it('keeps feet 3–8 and inches 0–11', () => {
    expect(validateHeight({ feet: 2, inches: 0 })).toBe('heightInvalid');
    expect(validateHeight({ feet: 9, inches: 0 })).toBe('heightInvalid');
    expect(validateHeight({ feet: 3, inches: 0 })).toBeNull();
    expect(validateHeight({ feet: 8, inches: 11 })).toBeNull();
    expect(validateHeight({ feet: 5, inches: 12 })).toBe('heightInvalid');
    expect(validateHeight({ feet: 5, inches: -1 })).toBe('heightInvalid');
    expect(validateHeight({ feet: 5.5, inches: 0 })).toBe('heightInvalid');
  });
});

describe('validateSiblings', () => {
  it('allows empty and zero', () => {
    expect(validateSiblings('')).toBeNull();
    expect(validateSiblings('0')).toBeNull();
    expect(validateSiblings('००')).toBeNull();
  });
  it('allows whole numbers up to 20', () => {
    for (const v of ['1', '2', '10', '20', '०३']) expect(validateSiblings(v)).toBeNull();
  });
  it.each(['21', '99', '-1', '1.5', '2 (1 married)', 'two', ' '.repeat(0) + 'x', '100'])('rejects %s', (v) => {
    expect(validateSiblings(v)).toBe('siblingsInvalid');
  });
});

describe('validateName', () => {
  it.each([
    'Rahul Sharma',
    'राहुल शर्मा',
    'प्रिया क्षत्रिय',
    "D'Souza",
    'Anne-Marie',
    'Dr. R. K. Narayan',
    'Sri Venkata Subrahmanyam',
    'Ravi Kumar, Jr.',
    'ਗੁਰਪ੍ਰੀਤ ਸਿੰਘ',
    'José',
    'श्रीमती ज्योत्स्ना‍ देवी',
    'Om',
  ])('accepts %s', (v) => expect(validateName(v, true)).toBeNull());

  it.each(['R', 'Rahul 123', '12345', 'Rahul@home', '!!', '१२३', '-Rahul'])('rejects %s', (v) => {
    expect(validateName(v, true)).toBe('nameInvalid');
  });

  it('requires a value when required, ignores surrounding spaces, caps the length', () => {
    expect(validateName('', true)).toBe('required');
    expect(validateName('   ', true)).toBe('required');
    expect(validateName('', false)).toBeNull();
    expect(validateName('  Rahul  ', true)).toBeNull();
    expect(validateName('A'.repeat(101), true)).toBe('tooLong');
  });
});

describe('validateAddress', () => {
  it('needs a few characters, allows multiple lines', () => {
    expect(validateAddress('', true)).toBe('required');
    expect(validateAddress('abc', true)).toBe('addressShort');
    expect(validateAddress('12, MG Road\nJaipur 302001', true)).toBeNull();
    expect(validateAddress('x'.repeat(501), true)).toBe('tooLong');
  });
});

describe('validatePersonal / validateFamily', () => {
  const valid = () => {
    const d = createEmptyDocument('en');
    d.personal = {
      ...d.personal,
      name: 'Rahul Sharma',
      gender: 'male',
      dateOfBirth: '1996-05-15',
      religion: 'Hindu',
      height: { feet: 5, inches: 8 },
      education: 'B.Tech',
      contactNumber: '+91 9876543210',
    };
    d.family = { ...d.family, fatherName: 'Suresh Sharma', motherName: 'Sunita Sharma', address: '12 MG Road, Jaipur' };
    return d;
  };

  it('an empty document fails the required personal fields only (optional ones pass)', () => {
    const errors = validatePersonal(createEmptyDocument('en').personal, TODAY);
    expect(Object.keys(errors).sort()).toEqual(['contactNumber', 'dateOfBirth', 'education', 'gender', 'height', 'name', 'religion'].sort());
    expect(errors.gender).toBe('genderRequired');
    expect(errors.height).toBe('heightRequired');
    expect(errors.complexion).toBeUndefined();
    expect(errors.occupation).toBeUndefined();
    expect(firstInvalid(errors, PERSONAL_ORDER)).toBe('name');
  });

  it('a complete personal section is valid', () => {
    expect(validatePersonal(valid().personal, TODAY)).toEqual({});
  });

  it('"Other" religion/complexion: the typed text is the value; empty religion is required', () => {
    const d = valid();
    d.personal.religion = 'Jewish';
    d.personal.complexion = 'Olive';
    expect(validatePersonal(d.personal, TODAY)).toEqual({});
    d.personal.religion = '';
    expect(validatePersonal(d.personal, TODAY).religion).toBe('required');
    d.personal.religion = 'x'.repeat(51);
    expect(validatePersonal(d.personal, TODAY).religion).toBe('tooLong');
  });

  it('an empty family section needs father, mother and address; siblings and contact are optional', () => {
    const errors = validateFamily(createEmptyDocument('en').family);
    expect(Object.keys(errors).sort()).toEqual(['address', 'fatherName', 'motherName']);
    expect(firstInvalid(errors, FAMILY_ORDER)).toBe('fatherName');
  });

  it('zero siblings is a valid answer; bad counts and phones are reported', () => {
    const d = valid();
    d.family.sisters = '0';
    d.family.brothers = '0';
    expect(validateFamily(d.family)).toEqual({});
    d.family.brothers = '25';
    d.family.familyContactNumber = '123';
    expect(validateFamily(d.family)).toEqual({ brothers: 'siblingsInvalid', familyContactNumber: 'phoneInvalid' });
  });
});

describe('religion / complexion presets', () => {
  it('recognises either language\'s label, case-insensitively', () => {
    expect(matchOption('religions', 'Hindu')).toBe('hindu');
    expect(matchOption('religions', ' hindu ')).toBe('hindu');
    expect(matchOption('religions', 'हिन्दू')).toBe('hindu');
    expect(matchOption('complexions', 'Wheatish brown')).toBe('wheatishBrown');
    expect(matchOption('complexions', 'गेहुँआ सांवला')).toBe('wheatishBrown');
  });

  it('anything else is "Other" (free text)', () => {
    expect(matchOption('religions', 'Jewish')).toBeNull();
    expect(matchOption('religions', '')).toBeNull();
    expect(matchOption('complexions', 'Olive')).toBeNull();
  });

  it('every preset has an English and a Hindi label', () => {
    for (const group of ['religions', 'complexions'] as const) {
      for (const id of OPTION_GROUPS[group]) {
        expect(optionLabel(group, id, 'en')).not.toBe(id);
        expect(optionLabel(group, id, 'hi')).toMatch(/[ऀ-ॿ]/);
      }
    }
  });
});

describe('every validation message exists in English and Hindi', () => {
  const keys = [
    'required', 'genderRequired', 'heightRequired', 'heightInvalid', 'nameInvalid', 'tooLong', 'phoneInvalid',
    'dobFuture', 'dobInvalid', 'dobTooYoung', 'dobTooOld', 'siblingsInvalid', 'addressShort', 'otherRequired', 'photoInvalid',
  ] as const;
  it.each(keys)('%s', (k) => {
    expect(dictionaries.en.validation[k]).toBeTruthy();
    expect(dictionaries.hi.validation[k]).toMatch(/[ऀ-ॿ]/);
  });
});
