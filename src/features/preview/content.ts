/**
 * What the biodata page prints, derived from the one BiodataDocument (never a copy of it).
 * Headings, labels, structured values (gender, age, height) and religion / complexion presets
 * picked from the list use the biodata's language (Q-P5-5); everything typed — and old values
 * whose origin is unknown — is passed through exactly as stored (D4). Empty fields and empty
 * sections are left out.
 */
import { format, getDictionary } from '../../i18n';
import type { BiodataDocument, FieldId, SectionId } from '../../state/schema';
import { ageFromDob, formatDob } from '../../utils/age';
import { formatHeight } from '../../utils/height';
import { displayChoice } from '../form/options';

export type RowId = FieldId | 'age';

export interface BiodataRow {
  id: RowId;
  label: string;
  value: string;
}

export interface BiodataSection {
  id: SectionId;
  heading: string;
  rows: BiodataRow[];
}

export interface BiodataContent {
  title: string;
  sections: BiodataSection[];
  photoLabel: string;
}

export function buildContent(doc: BiodataDocument, today: Date = new Date()): BiodataContent {
  const lang = doc.outputLanguage;
  const L = getDictionary(lang).biodata;
  const p = doc.personal;
  const f = doc.family;
  const age = ageFromDob(p.dateOfBirth, today);
  const row = (id: RowId, value: string): BiodataRow => ({ id, label: L.fields[id], value });

  const sections: BiodataSection[] = [
    {
      id: 'personal',
      heading: L.sections.personal,
      rows: [
        row('name', p.name),
        row('gender', p.gender ? L.genderValues[p.gender] : ''),
        row('dateOfBirth', formatDob(p.dateOfBirth)),
        row('age', age === null ? '' : format(L.ageYears, { age })),
        row('religion', displayChoice('religions', p.religion, p.religionChoice, lang)),
        row('height', formatHeight(p.height, lang)),
        row('complexion', displayChoice('complexions', p.complexion, p.complexionChoice, lang)),
        row('education', p.education),
        row('occupation', p.occupation),
      ],
    },
    {
      id: 'family',
      heading: L.sections.family,
      rows: [
        row('fatherName', f.fatherName),
        row('fatherOccupation', f.fatherOccupation),
        row('motherName', f.motherName),
        row('motherOccupation', f.motherOccupation),
        row('sisters', f.sisters),
        row('brothers', f.brothers),
      ],
    },
    {
      id: 'contact',
      heading: L.sections.contact,
      rows: [row('contactNumber', p.contactNumber), row('familyContactNumber', f.familyContactNumber), row('address', f.address)],
    },
  ];

  return {
    title: L.title,
    photoLabel: L.fields.photo,
    sections: sections.map((s) => ({ ...s, rows: s.rows.filter((r) => r.value.trim() !== '') })).filter((s) => s.rows.length > 0),
  };
}

/** The complete printed entries for the given row ids, in page order (for the overflow list). */
export function entriesById(content: BiodataContent, ids: readonly string[]): BiodataRow[] {
  return content.sections.flatMap((s) => s.rows).filter((r) => ids.includes(r.id));
}
