/**
 * Phase 2 spike A4 biodata page (templates 1 and 3 only). Phase 5 replaces this with the real
 * template registry and layouts. Built only from what both rasterizers support: mm/pt sizes,
 * <img> backgrounds, borders, text — no pseudo-elements, transforms or shadows.
 */
import { format, getDictionary, htmlLang } from '../../../i18n';
import type { BiodataDocument } from '../../../state/schema';
import { ageFromDob, formatDob } from '../../../utils/age';
import { formatHeight } from '../../../utils/height';
import './spike-page.css';

export type SpikeTemplate = 'template-1' | 'template-3';

interface Props {
  doc: BiodataDocument;
  template: SpikeTemplate;
  photoUrl: string | null;
  /** JPEG print copy of the photo (used only by Print / Save as PDF). */
  photoPrintUrl?: string;
  today: Date;
}

export function SpikePage({ doc, template, photoUrl, photoPrintUrl, today }: Props) {
  const lang = doc.outputLanguage;
  const L = getDictionary(lang).biodata;
  const p = doc.personal;
  const f = doc.family;
  const age = ageFromDob(p.dateOfBirth, today);

  const personal: [string, string][] = [
    [L.fields.name, p.name],
    [L.fields.gender, p.gender ? L.genderValues[p.gender] : ''],
    [L.fields.dateOfBirth, formatDob(p.dateOfBirth)],
    [L.fields.age, age === null ? '' : format(L.ageYears, { age })],
    [L.fields.religion, p.religion],
    [L.fields.height, formatHeight(p.height, lang)],
    [L.fields.complexion, p.complexion],
    [L.fields.education, p.education],
    [L.fields.occupation, p.occupation],
  ];
  const family: [string, string][] = [
    [L.fields.fatherName, f.fatherName],
    [L.fields.fatherOccupation, f.fatherOccupation],
    [L.fields.motherName, f.motherName],
    [L.fields.motherOccupation, f.motherOccupation],
    [L.fields.sisters, f.sisters],
    [L.fields.brothers, f.brothers],
  ];
  const contact: [string, string][] = [
    [L.fields.contactNumber, p.contactNumber],
    [L.fields.familyContactNumber, f.familyContactNumber],
    [L.fields.address, f.address],
  ];

  return (
    <article class={`bp bp--${template} bp--${lang}`} lang={htmlLang[lang]} data-biodata-page data-template={template}>
      <img class="bp__bg" src={`/images/templates/${template}.webp`} data-print-src={`/images/templates/${template}-print.jpg`} alt="" width={2480} height={3508} decoding="sync" />
      <div class="bp__content">
        <h1 class="bp__title">{L.title}</h1>
        <div class="bp__intro">
          <Section id="personal" heading={L.sections.personal} rows={personal} />
          {photoUrl && (
            <div class="bp__photo-frame">
              <img class="bp__photo" src={photoUrl} data-print-src={photoPrintUrl} alt={L.fields.photo} width={600} height={760} decoding="sync" />
            </div>
          )}
        </div>
        <Section id="family" heading={L.sections.family} rows={family} />
        <Section id="contact" heading={L.sections.contact} rows={contact} />
      </div>
    </article>
  );
}

function Section({ id, heading, rows }: { id: string; heading: string; rows: [string, string][] }) {
  const filled = rows.filter(([, v]) => v.trim() !== '');
  if (filled.length === 0) return null;
  return (
    <section class={`bp__section bp__section--${id}`}>
      <h2 class="bp__heading">{heading}</h2>
      <div class="bp__rule" />
      <dl class="bp__rows">
        {filled.map(([label, value]) => (
          <div class="bp__row" key={label}>
            <dt class="bp__label">{label}</dt>
            <dd class="bp__value">
              <span class="bp__colon" aria-hidden="true">:</span>
              <span class="bp__text">{value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
