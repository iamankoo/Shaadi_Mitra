/**
 * The single versioned document behind the form, preview, autosave and PDF.
 * See architecture.md §4. Fields are exactly the locked list (owner decision D3).
 */

export const SCHEMA_VERSION = 1;

export type Lang = 'en' | 'hi';
export const LANGS: readonly Lang[] = ['en', 'hi'];

export type Gender = 'male' | 'female' | '';
export type ChoiceSource = 'preset' | 'custom';

export const TEMPLATE_IDS = ['template-1', 'template-2', 'template-3', 'template-4'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
export const DEFAULT_TEMPLATE: TemplateId = 'template-1';

export interface Height {
  feet: number | null;
  inches: number | null;
}

export interface PersonalDetails {
  name: string;
  gender: Gender;
  /** ISO `yyyy-mm-dd`, or '' when not set. Age is always derived, never stored. */
  dateOfBirth: string;
  religion: string;
  height: Height;
  complexion: string;
  education: string;
  occupation: string;
  contactNumber: string;
  /**
   * How religion / complexion were chosen: picked from the list ('preset', printed in the biodata
   * language) or typed under "Other" ('custom', printed exactly). Absent when empty and in drafts
   * saved before this marker existed: those store only the text, so a value that equals a preset
   * label cannot be told apart from the same word typed by hand — it is printed as stored.
   */
  religionChoice?: ChoiceSource;
  complexionChoice?: ChoiceSource;
  /** The photo itself lives in IndexedDB (storage/photoStore.ts). */
  hasPhoto: boolean;
}

export interface FamilyDetails {
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  sisters: string;
  brothers: string;
  familyContactNumber: string;
  address: string;
}

export const PERSONAL_FIELDS = [
  'name',
  'gender',
  'dateOfBirth',
  'religion',
  'height',
  'complexion',
  'education',
  'occupation',
  'contactNumber',
] as const;
export const FAMILY_FIELDS = [
  'fatherName',
  'fatherOccupation',
  'motherName',
  'motherOccupation',
  'sisters',
  'brothers',
  'familyContactNumber',
  'address',
] as const;
export type PersonalFieldId = (typeof PERSONAL_FIELDS)[number];
export type FamilyFieldId = (typeof FAMILY_FIELDS)[number];
export type FieldId = PersonalFieldId | FamilyFieldId | 'photo';
export const FIELD_IDS: readonly FieldId[] = [...PERSONAL_FIELDS, ...FAMILY_FIELDS, 'photo'];

export const SECTION_IDS = ['personal', 'family', 'contact'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Crop of the original photo shown inside the photo frame (Phase 6 defines the editor). */
export interface PhotoCrop {
  /** Centre of the visible area, as a fraction (0–1) of the original image width/height. */
  x: number;
  y: number;
  /** 1 = the photo just covers the frame; larger values zoom in. */
  zoom: number;
}

export type TextAlign = 'left' | 'center' | 'right';
export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center', 'right'];

export interface TextStyle {
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: TextAlign;
}

export const TEXT_ROLES = ['heading', 'label', 'value'] as const;
export type TextRole = (typeof TEXT_ROLES)[number];

export interface LabelOverride {
  en?: string;
  hi?: string;
}

export interface PhotoFrame {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

/**
 * Every property is optional; anything absent falls back to the template's default.
 * "Restore original design" (D5) resets this object to `{}` — data is never touched.
 */
export interface Customization {
  fontScale?: number;
  styles?: Partial<Record<TextRole, TextStyle>>;
  sectionStyles?: Partial<Record<SectionId, TextStyle>>;
  spacing?: { lineHeight?: number; sectionGapMm?: number };
  hiddenFields?: FieldId[];
  hiddenSections?: SectionId[];
  sectionOrder?: SectionId[];
  labelOverrides?: Partial<Record<FieldId | SectionId | 'title', LabelOverride>>;
  photoFrame?: PhotoFrame;
}

export interface BiodataDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  /** ISO timestamp of the last change. */
  updatedAt: string;
  personal: PersonalDetails;
  family: FamilyDetails;
  photoCrop: PhotoCrop | null;
  templateId: TemplateId;
  /** Language of the biodata's labels/headings. Values are always printed as typed (D4). */
  outputLanguage: Lang;
  customization: Customization;
}

export function createEmptyDocument(outputLanguage: Lang = 'en', now = new Date()): BiodataDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now.toISOString(),
    personal: {
      name: '',
      gender: '',
      dateOfBirth: '',
      religion: '',
      height: { feet: null, inches: null },
      complexion: '',
      education: '',
      occupation: '',
      contactNumber: '',
      hasPhoto: false,
    },
    family: {
      fatherName: '',
      fatherOccupation: '',
      motherName: '',
      motherOccupation: '',
      sisters: '',
      brothers: '',
      familyContactNumber: '',
      address: '',
    },
    photoCrop: null,
    templateId: DEFAULT_TEMPLATE,
    outputLanguage,
    customization: {},
  };
}

/** True when the user has entered anything worth offering to restore. */
export function hasUserContent(doc: BiodataDocument): boolean {
  const p = doc.personal;
  const textFilled = [
    p.name, p.gender, p.dateOfBirth, p.religion, p.complexion, p.education, p.occupation, p.contactNumber,
    ...FAMILY_FIELDS.map((f) => doc.family[f]),
  ].some((v) => v.trim() !== '');
  return textFilled || p.height.feet !== null || p.hasPhoto;
}
