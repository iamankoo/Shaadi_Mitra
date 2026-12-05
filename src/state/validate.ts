/**
 * Turns untrusted saved data (from localStorage) into a well-formed BiodataDocument.
 * Every field is copied only if it has the right type and range; anything else falls back to
 * the empty default. Never throws.
 *
 * Saved text is never shortened here, however long: the form's inputs limit what can be typed,
 * and cutting on load would be written back by the next autosave, losing the original for good.
 */
import {
  FIELD_IDS,
  LANGS,
  SECTION_IDS,
  SCHEMA_VERSION,
  TEMPLATE_IDS,
  TEXT_ALIGNS,
  TEXT_ROLES,
  createEmptyDocument,
  type BiodataDocument,
  type Customization,
  type FamilyDetails,
  type FieldId,
  type Gender,
  type Height,
  type Lang,
  type LabelOverride,
  type PersonalDetails,
  type PhotoCrop,
  type PhotoFrame,
  type SectionId,
  type TemplateId,
  type TextStyle,
} from './schema';

type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numIn = (v: unknown, min: number, max: number): number | undefined =>
  finite(v) && v >= min && v <= max ? v : undefined;
const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | undefined =>
  typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : undefined;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(v: string): boolean {
  if (!ISO_DATE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function sanitizeHeight(v: unknown): Height {
  if (!isObj(v)) return { feet: null, inches: null };
  const feet = Number.isInteger(v.feet) ? numIn(v.feet, 3, 8) : undefined;
  if (feet === undefined) return { feet: null, inches: null };
  const inches = Number.isInteger(v.inches) ? numIn(v.inches, 0, 11) : undefined;
  return { feet, inches: inches ?? 0 };
}

const isChoice = (v: unknown): v is 'preset' | 'custom' => v === 'preset' || v === 'custom';

function sanitizePersonal(v: unknown, base: PersonalDetails): PersonalDetails {
  if (!isObj(v)) return base;
  const dob = str(v.dateOfBirth).slice(0, 10); // a date, not free text
  return {
    name: str(v.name),
    gender: oneOf<Gender>(v.gender, ['male', 'female', '']) ?? '',
    dateOfBirth: isValidIsoDate(dob) ? dob : '',
    religion: str(v.religion),
    height: sanitizeHeight(v.height),
    complexion: str(v.complexion),
    education: str(v.education),
    occupation: str(v.occupation),
    contactNumber: str(v.contactNumber),
    hasPhoto: v.hasPhoto === true,
    // Only kept when valid, so drafts without it are restored exactly as they were.
    ...(isChoice(v.religionChoice) ? { religionChoice: v.religionChoice } : {}),
    ...(isChoice(v.complexionChoice) ? { complexionChoice: v.complexionChoice } : {}),
  };
}

function sanitizeFamily(v: unknown, base: FamilyDetails): FamilyDetails {
  if (!isObj(v)) return base;
  return {
    fatherName: str(v.fatherName),
    fatherOccupation: str(v.fatherOccupation),
    motherName: str(v.motherName),
    motherOccupation: str(v.motherOccupation),
    sisters: str(v.sisters),
    brothers: str(v.brothers),
    familyContactNumber: str(v.familyContactNumber),
    address: str(v.address),
  };
}

function sanitizePhotoCrop(v: unknown): PhotoCrop | null {
  if (!isObj(v)) return null;
  const x = numIn(v.x, 0, 1);
  const y = numIn(v.y, 0, 1);
  const zoom = numIn(v.zoom, 1, 10);
  return x === undefined || y === undefined || zoom === undefined ? null : { x, y, zoom };
}

export function sanitizeTextStyle(v: unknown): TextStyle | undefined {
  if (!isObj(v)) return undefined;
  const out: TextStyle = {};
  if (typeof v.fontFamily === 'string' && v.fontFamily.length <= 80) out.fontFamily = v.fontFamily;
  const size = numIn(v.fontSizePt, 6, 48);
  if (size !== undefined) out.fontSizePt = size;
  if (typeof v.bold === 'boolean') out.bold = v.bold;
  if (typeof v.italic === 'boolean') out.italic = v.italic;
  if (typeof v.color === 'string' && HEX_COLOR.test(v.color)) out.color = v.color;
  const align = oneOf(v.align, TEXT_ALIGNS);
  if (align) out.align = align;
  return Object.keys(out).length ? out : undefined;
}

function sanitizeRecord<K extends string, V>(
  v: unknown,
  keys: readonly K[],
  each: (x: unknown) => V | undefined,
): Partial<Record<K, V>> | undefined {
  if (!isObj(v)) return undefined;
  const out: Partial<Record<K, V>> = {};
  for (const k of keys) {
    const s = each(v[k]);
    if (s !== undefined) out[k] = s;
  }
  return Object.keys(out).length ? out : undefined;
}

function uniqueList<T extends string>(v: unknown, options: readonly T[]): T[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = [...new Set(v.filter((x): x is T => oneOf(x, options) !== undefined))];
  return out.length ? out : undefined;
}

function sanitizeLabelOverride(v: unknown): LabelOverride | undefined {
  if (!isObj(v)) return undefined;
  const out: LabelOverride = {};
  for (const lang of LANGS) {
    if (typeof v[lang] === 'string') out[lang] = v[lang] as string;
  }
  return Object.keys(out).length ? out : undefined;
}

function sanitizePhotoFrame(v: unknown): PhotoFrame | undefined {
  if (!isObj(v)) return undefined;
  const xMm = numIn(v.xMm, 0, 210);
  const yMm = numIn(v.yMm, 0, 297);
  const widthMm = numIn(v.widthMm, 10, 210);
  const heightMm = numIn(v.heightMm, 10, 297);
  if (xMm === undefined || yMm === undefined || widthMm === undefined || heightMm === undefined) return undefined;
  return { xMm, yMm, widthMm, heightMm };
}

export function sanitizeCustomization(v: unknown): Customization {
  if (!isObj(v)) return {};
  const out: Customization = {};
  const fontScale = numIn(v.fontScale, 0.5, 2);
  if (fontScale !== undefined) out.fontScale = fontScale;
  const styles = sanitizeRecord(v.styles, TEXT_ROLES, sanitizeTextStyle);
  if (styles) out.styles = styles;
  const sectionStyles = sanitizeRecord(v.sectionStyles, SECTION_IDS, sanitizeTextStyle);
  if (sectionStyles) out.sectionStyles = sectionStyles;
  if (isObj(v.spacing)) {
    const spacing: NonNullable<Customization['spacing']> = {};
    const lineHeight = numIn(v.spacing.lineHeight, 0.8, 3);
    const sectionGapMm = numIn(v.spacing.sectionGapMm, 0, 40);
    if (lineHeight !== undefined) spacing.lineHeight = lineHeight;
    if (sectionGapMm !== undefined) spacing.sectionGapMm = sectionGapMm;
    if (Object.keys(spacing).length) out.spacing = spacing;
  }
  const hiddenFields = uniqueList<FieldId>(v.hiddenFields, FIELD_IDS);
  if (hiddenFields) out.hiddenFields = hiddenFields;
  const hiddenSections = uniqueList<SectionId>(v.hiddenSections, SECTION_IDS);
  if (hiddenSections) out.hiddenSections = hiddenSections;
  const order = uniqueList<SectionId>(v.sectionOrder, SECTION_IDS);
  // An order is only meaningful if it is a full permutation of the sections.
  if (order && order.length === SECTION_IDS.length) out.sectionOrder = order;
  const labelKeys = [...FIELD_IDS, ...SECTION_IDS, 'title'] as const;
  const labelOverrides = sanitizeRecord(v.labelOverrides, labelKeys, sanitizeLabelOverride);
  if (labelOverrides) out.labelOverrides = labelOverrides;
  const photoFrame = sanitizePhotoFrame(v.photoFrame);
  if (photoFrame) out.photoFrame = photoFrame;
  return out;
}

/**
 * Validates a document that is already at the current schema version.
 * Returns null if the input is not a document at all.
 */
export function sanitizeDocument(v: unknown): BiodataDocument | null {
  if (!isObj(v) || v.schemaVersion !== SCHEMA_VERSION) return null;
  if (!isObj(v.personal) && !isObj(v.family)) return null;
  const outputLanguage = oneOf<Lang>(v.outputLanguage, LANGS) ?? 'en';
  const base = createEmptyDocument(outputLanguage);
  const updatedAt = typeof v.updatedAt === 'string' && !Number.isNaN(Date.parse(v.updatedAt)) ? v.updatedAt : base.updatedAt;
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt,
    personal: sanitizePersonal(v.personal, base.personal),
    family: sanitizeFamily(v.family, base.family),
    photoCrop: sanitizePhotoCrop(v.photoCrop),
    templateId: oneOf<TemplateId>(v.templateId, TEMPLATE_IDS) ?? base.templateId,
    outputLanguage,
    customization: sanitizeCustomization(v.customization),
  };
}
