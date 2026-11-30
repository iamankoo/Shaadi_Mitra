import { describe, expect, it, vi } from 'vitest';
import { parseHash } from '../../src/app/router';
import { ageFromDob, formatDob } from '../../src/utils/age';
import { debounce } from '../../src/utils/debounce';
import { FALLBACK_USERNAME, pdfBaseName, pdfFileName, sanitizeUsername } from '../../src/utils/filename';
import { formatHeight, heightToCm } from '../../src/utils/height';

describe('pdfFileName (locked requirement 10)', () => {
  it.each([
    ['Rahul Sharma', 'Rahul_Sharma_BIO-DATA_ARIL-Labs.pdf'],
    ['  Rahul   Kumar  Sharma ', 'Rahul_Kumar_Sharma_BIO-DATA_ARIL-Labs.pdf'],
    ['राहुल शर्मा', 'राहुल_शर्मा_BIO-DATA_ARIL-Labs.pdf'],
    ['क्षितिज त्रिपाठी', 'क्षितिज_त्रिपाठी_BIO-DATA_ARIL-Labs.pdf'],
    ['Dr. Anjali Verma', 'Dr._Anjali_Verma_BIO-DATA_ARIL-Labs.pdf'],
    ['Mary-Jane', 'Mary-Jane_BIO-DATA_ARIL-Labs.pdf'],
    ['', 'Biodata_BIO-DATA_ARIL-Labs.pdf'],
    ['   ', 'Biodata_BIO-DATA_ARIL-Labs.pdf'],
    ['😀🎉', 'Biodata_BIO-DATA_ARIL-Labs.pdf'],
    ['Priya 😀 Singh', 'Priya_Singh_BIO-DATA_ARIL-Labs.pdf'],
    ['a/b\\c:d*e?f"g<h>i|j', 'abcdefghij_BIO-DATA_ARIL-Labs.pdf'],
    ['../../etc/passwd', 'etcpasswd_BIO-DATA_ARIL-Labs.pdf'],
    ['.hidden', 'hidden_BIO-DATA_ARIL-Labs.pdf'],
    ['Tab\tNew\nLine', 'Tab_New_Line_BIO-DATA_ARIL-Labs.pdf'],
    ['Null\u0000Byte', 'NullByte_BIO-DATA_ARIL-Labs.pdf'],
    ['O’Brien', 'OBrien_BIO-DATA_ARIL-Labs.pdf'],
  ])('%j → %s', (name, expected) => {
    expect(pdfFileName(name)).toBe(expected);
  });

  it('normalizes decomposed Unicode (NFC)', () => {
    expect(sanitizeUsername('René')).toBe('René');
  });

  it('caps very long names at 60 characters without splitting a conjunct', () => {
    const latin = sanitizeUsername('A'.repeat(200));
    expect(latin).toBe('A'.repeat(60));
    // 'क्ष' is three code points forming one grapheme; 20 of them = exactly 60 code points.
    const hindi = sanitizeUsername('क्ष'.repeat(25));
    expect([...hindi].length).toBeLessThanOrEqual(60);
    expect(hindi).toBe('क्ष'.repeat(20));
    // Cutting mid-grapheme would leave a dangling virama (्) at the end.
    expect(sanitizeUsername('a' + 'क्ष'.repeat(25)).endsWith('्')).toBe(false);
  });

  it('never ends in a separator after truncation', () => {
    const s = sanitizeUsername('A'.repeat(59) + ' B');
    expect(s.endsWith('_')).toBe(false);
  });

  it('base name is the print-dialog suggestion (no extension)', () => {
    expect(pdfBaseName('Rahul Sharma')).toBe('Rahul_Sharma_BIO-DATA_ARIL-Labs');
    expect(FALLBACK_USERNAME).toBe('Biodata');
  });
});

describe('ageFromDob', () => {
  const on = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
    return new Date(y, m - 1, d, 12);
  };

  it.each([
    ['1998-02-14', '2026-11-30', 28],
    ['1998-12-01', '2026-11-30', 27],
    ['1998-11-30', '2026-11-30', 28], // birthday today
    ['1998-12-31', '2026-12-30', 27], // day before birthday
    ['2026-11-30', '2026-11-30', 0],
  ])('born %s, on %s → %i', (dob, today, age) => {
    expect(ageFromDob(dob, on(today))).toBe(age);
  });

  it('handles 29 February birthdays', () => {
    expect(ageFromDob('2000-02-29', on('2025-02-28'))).toBe(24); // non-leap year: not yet
    expect(ageFromDob('2000-02-29', on('2025-03-01'))).toBe(25);
    expect(ageFromDob('2000-02-29', on('2024-02-29'))).toBe(24); // leap year: on the day
    expect(ageFromDob('2000-02-29', on('2024-02-28'))).toBe(23);
  });

  it('returns null for future, empty or invalid dates', () => {
    expect(ageFromDob('2026-12-01', on('2026-11-30'))).toBeNull();
    expect(ageFromDob('', on('2026-11-30'))).toBeNull();
    expect(ageFromDob('1999-02-29', on('2026-11-30'))).toBeNull();
  });

  it('formats as dd/mm/yyyy', () => {
    expect(formatDob('1998-02-04')).toBe('04/02/1998');
    expect(formatDob('bad')).toBe('');
  });
});

describe('height', () => {
  it('formats per output language with digits unchanged', () => {
    expect(formatHeight({ feet: 5, inches: 8 }, 'en')).toBe('5 ft 8 in');
    expect(formatHeight({ feet: 5, inches: 8 }, 'hi')).toBe('5 फुट 8 इंच');
    expect(formatHeight({ feet: 6, inches: 0 }, 'en')).toBe('6 ft');
    expect(formatHeight({ feet: 6, inches: null }, 'hi')).toBe('6 फुट');
    expect(formatHeight({ feet: null, inches: null }, 'en')).toBe('');
  });

  it('converts to centimetres', () => {
    expect(heightToCm({ feet: 5, inches: 8 })).toBe(173);
    expect(heightToCm({ feet: null, inches: null })).toBeNull();
  });
});

describe('debounce', () => {
  it('runs once with the latest arguments; flush and cancel work', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d(1);
    d(2);
    expect(d.pending()).toBe(true);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(2);

    d(3);
    d.flush();
    expect(fn).toHaveBeenLastCalledWith(3);
    expect(d.pending()).toBe(false);

    d(4);
    d.cancel();
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(2);
    d.flush(); // no-op when nothing is pending
    expect(fn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe('router', () => {
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/welcome', 'splash'],
    ['#/create', 'editor'],
    ['#/templates', 'templates'],
    ['#/features', 'features'],
    ['#/help', 'help'],
    ['#/unknown', 'home'],
    ['#/dev/pdf-lab', 'home'],
  ])('%j → %s', (hash, routeName) => {
    expect(parseHash(hash, false)).toBe(routeName);
  });

  it('exposes the dev specimen only in development', () => {
    expect(parseHash('#/dev/specimen', true)).toBe('dev-specimen');
    expect(parseHash('#/dev/specimen', false)).toBe('home');
  });
});
