/**
 * Validation rules for the details form (Phase 4). Pure functions over the single
 * BiodataDocument — the form, tests and (later) the PDF export all share these rules.
 *
 * Each validator returns only the fields that are wrong, mapped to an error key that is also a
 * key of `dictionary.validation` (so every message exists in English and Hindi).
 * Nothing here ever changes what the user typed.
 */
import { ageFromDob } from '../utils/age';
import type { FamilyDetails, PersonalDetails } from './schema';
import { isValidIsoDate } from './validate';

export type ErrorKey =
  | 'required'
  | 'genderRequired'
  | 'heightRequired'
  | 'heightInvalid'
  | 'nameInvalid'
  | 'tooLong'
  | 'phoneInvalid'
  | 'dobFuture'
  | 'dobInvalid'
  | 'dobTooYoung'
  | 'dobTooOld'
  | 'siblingsInvalid'
  | 'addressShort'
  /** Used by the form for "Other" pickers and the photo slot (messages live in dictionary.validation). */
  | 'otherRequired'
  | 'photoInvalid';

/** Marriage biodata is for adults. The lower legal marriage age in India is 18 (women). */
export const MIN_AGE = 18;
export const MAX_AGE = 100;
export const HEIGHT_FEET = { min: 3, max: 8 } as const;
export const MAX_SIBLINGS = 20;

export const LIMITS = {
  name: 100,
  education: 150,
  occupation: 100,
  other: 50,
  phone: 20,
  address: 500,
  addressMin: 5,
} as const;

export type PersonalErrors = Partial<Record<Exclude<keyof PersonalDetails, 'hasPhoto'>, ErrorKey>>;
export type FamilyErrors = Partial<Record<keyof FamilyDetails, ErrorKey>>;

/** The order the form shows fields in (used to find the first invalid one). */
export const PERSONAL_ORDER = [
  'name',
  'gender',
  'dateOfBirth',
  'religion',
  'height',
  'complexion',
  'education',
  'occupation',
  'contactNumber',
] as const satisfies readonly (keyof PersonalErrors)[];

export const FAMILY_ORDER = [
  'fatherName',
  'fatherOccupation',
  'motherName',
  'motherOccupation',
  'sisters',
  'brothers',
  'familyContactNumber',
  'address',
] as const satisfies readonly (keyof FamilyErrors)[];

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

/** Devanagari digits (०–९) → ASCII, so a Hindi keyboard works for numbers. Other text is unchanged. */
export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

/** Letters (any script), combining marks, joiners and a few punctuation marks real names use. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}‌‍\s.'’\-,]*$/u;

/** Validates a person's name. Returns null when fine. Accepts any script; rejects digits/symbols. */
export function validateName(raw: string, required: boolean): ErrorKey | null {
  const v = raw.trim();
  if (v === '') return required ? 'required' : null;
  if (v.length > LIMITS.name) return 'tooLong';
  return v.length >= 2 && NAME_RE.test(v) ? null : 'nameInvalid';
}

/** Free text (education, occupation, "other" values): any content, length-limited. */
export function validateText(raw: string, required: boolean, max: number): ErrorKey | null {
  const v = raw.trim();
  if (v === '') return required ? 'required' : null;
  return v.length > max ? 'tooLong' : null;
}

/**
 * Indian mobile/landline number: exactly 10 digits, optionally prefixed with +91. Spaces and
 * hyphens between digits are tolerated (and Devanagari digits), but never changed in storage.
 */
export function validatePhone(raw: string, required: boolean): ErrorKey | null {
  const v = toAsciiDigits(raw).trim();
  if (v === '') return required ? 'required' : null;
  const rest = v.startsWith('+91') ? v.slice(3).replace(/^[\s-]+/, '') : v;
  if (!/^\d(?:[\d\s-]*\d)?$/.test(rest)) return 'phoneInvalid';
  return rest.replace(/\D/g, '').length === 10 ? null : 'phoneInvalid';
}

/** The digits of a valid number without the +91 (for tests and later use). */
export function phoneDigits(raw: string): string {
  const v = toAsciiDigits(raw).trim();
  const rest = v.startsWith('+91') ? v.slice(3) : v;
  return rest.replace(/\D/g, '');
}

/** Today as a local `yyyy-mm-dd` string (for the date input's `max`). */
export function todayIso(today: Date = new Date()): string {
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${m}-${d}`;
}

/** Earliest date of birth accepted (today minus MAX_AGE years), for the date input's `min`. */
export function oldestDobIso(today: Date = new Date()): string {
  return todayIso(new Date(today.getFullYear() - MAX_AGE - 1, today.getMonth(), today.getDate()));
}

export function validateDob(dob: string, today: Date = new Date()): ErrorKey | null {
  if (dob.trim() === '') return 'required';
  if (!isValidIsoDate(dob)) return 'dobInvalid';
  if (dob > todayIso(today)) return 'dobFuture';
  const age = ageFromDob(dob, today);
  if (age === null) return 'dobInvalid';
  if (age < MIN_AGE) return 'dobTooYoung';
  if (age > MAX_AGE) return 'dobTooOld';
  return null;
}

export function validateHeight(h: PersonalDetails['height']): ErrorKey | null {
  if (h.feet === null) return 'heightRequired';
  if (!Number.isInteger(h.feet) || h.feet < HEIGHT_FEET.min || h.feet > HEIGHT_FEET.max) return 'heightInvalid';
  const inches = h.inches ?? 0;
  return Number.isInteger(inches) && inches >= 0 && inches <= 11 ? null : 'heightInvalid';
}

/** Brother/sister counts: optional; when given, a whole number 0–20 ("0" is a valid answer). */
export function validateSiblings(raw: string): ErrorKey | null {
  const v = toAsciiDigits(raw).trim();
  if (v === '') return null;
  return /^\d{1,2}$/.test(v) && Number(v) <= MAX_SIBLINGS ? null : 'siblingsInvalid';
}

export function validateAddress(raw: string, required: boolean): ErrorKey | null {
  const v = raw.trim();
  if (v === '') return required ? 'required' : null;
  if (v.length < LIMITS.addressMin) return 'addressShort';
  return v.length > LIMITS.address ? 'tooLong' : null;
}

/**
 * Step 1. Required: name, gender, date of birth, religion, height, education, contact number.
 * Optional: complexion, occupation (a student or homemaker may have none).
 */
export function validatePersonal(p: PersonalDetails, today: Date = new Date()): PersonalErrors {
  const errors: PersonalErrors = {};
  const set = (k: keyof PersonalErrors, e: ErrorKey | null) => {
    if (e) errors[k] = e;
  };
  set('name', validateName(p.name, true));
  if (p.gender !== 'male' && p.gender !== 'female') errors.gender = 'genderRequired';
  set('dateOfBirth', validateDob(p.dateOfBirth, today));
  set('religion', validateText(p.religion, true, LIMITS.other));
  set('height', validateHeight(p.height));
  set('complexion', validateText(p.complexion, false, LIMITS.other));
  set('education', validateText(p.education, true, LIMITS.education));
  set('occupation', validateText(p.occupation, false, LIMITS.occupation));
  set('contactNumber', validatePhone(p.contactNumber, true));
  return errors;
}

/**
 * Step 2. Required: father's name, mother's name, address. Everything else is optional but
 * checked when filled (siblings 0–20, family contact like any Indian number).
 */
export function validateFamily(f: FamilyDetails): FamilyErrors {
  const errors: FamilyErrors = {};
  const set = (k: keyof FamilyErrors, e: ErrorKey | null) => {
    if (e) errors[k] = e;
  };
  set('fatherName', validateName(f.fatherName, true));
  set('fatherOccupation', validateText(f.fatherOccupation, false, LIMITS.occupation));
  set('motherName', validateName(f.motherName, true));
  set('motherOccupation', validateText(f.motherOccupation, false, LIMITS.occupation));
  set('sisters', validateSiblings(f.sisters));
  set('brothers', validateSiblings(f.brothers));
  set('familyContactNumber', validatePhone(f.familyContactNumber, false));
  set('address', validateAddress(f.address, true));
  return errors;
}

export function firstInvalid<K extends string>(errors: Partial<Record<K, ErrorKey>>, order: readonly K[]): K | null {
  return order.find((k) => errors[k] !== undefined) ?? null;
}
