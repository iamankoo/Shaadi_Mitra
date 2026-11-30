/**
 * Hard-coded biodata for the Phase 2 PDF lab (one English, one Hindi).
 *
 * The Hindi values deliberately cover what breaks in poor Devanagari shaping or text
 * extraction: conjuncts (क्ष त्र द्व श्र ज्ञ त्त द्य), the ि matra drawn before its consonant
 * (अदिति, द्विवेदी, विद्या), reph (आर्यन, प्रधानाचार्य), nukta (सॉफ़्टवेयर, इन्फ़ोसिस),
 * ृ (गृहिणी, सेवानिवृत्त), chandrabindu (गेहुँआ), ऋ (ऋषभ) and Devanagari digits.
 * Values are printed exactly as typed (D4).
 */
import { createEmptyDocument, type BiodataDocument, type Lang } from '../../../state/schema';

function sampleEn(): BiodataDocument {
  const doc = createEmptyDocument('en', new Date('2026-11-30T00:00:00Z'));
  doc.personal = {
    name: 'Aditi Kshatriya',
    gender: 'female',
    dateOfBirth: '1998-02-14',
    religion: 'Hindu',
    height: { feet: 5, inches: 4 },
    complexion: 'Wheatish',
    education: 'M.B.A. (Finance), B.Com.',
    occupation: 'Software Engineer, Infosys',
    contactNumber: '+91 98765 43210',
    hasPhoto: true,
  };
  doc.family = {
    fatherName: 'Shri Ramprasad Dwivedi',
    fatherOccupation: 'Retired Principal',
    motherName: 'Smt. Vidya Dwivedi',
    motherOccupation: 'Homemaker',
    sisters: '1 (married) — Shraddha',
    brothers: '2 — Rishabh (Engineer), Aaryan (Student)',
    familyContactNumber: '+91 91234 56780',
    address: '12/3, Ganga Vihar, Gyanpur, Uttar Pradesh – 221304',
  };
  return doc;
}

function sampleHi(): BiodataDocument {
  const doc = createEmptyDocument('hi', new Date('2026-11-30T00:00:00Z'));
  doc.personal = {
    name: 'अदिति क्षत्रिय',
    gender: 'female',
    dateOfBirth: '1998-02-14',
    religion: 'हिन्दू',
    height: { feet: 5, inches: 4 },
    complexion: 'गेहुँआ',
    education: 'एम.बी.ए. (वित्त), बी.कॉम.',
    occupation: 'सॉफ़्टवेयर इंजीनियर, इन्फ़ोसिस',
    contactNumber: '+91 98765 43210',
    hasPhoto: true,
  };
  doc.family = {
    fatherName: 'श्री रामप्रसाद द्विवेदी',
    fatherOccupation: 'सेवानिवृत्त प्रधानाचार्य',
    motherName: 'श्रीमती विद्या द्विवेदी',
    motherOccupation: 'गृहिणी',
    sisters: '१ (विवाहित) — श्रद्धा',
    brothers: '२ — ऋषभ (इंजीनियर), आर्यन (छात्र)',
    familyContactNumber: '+91 91234 56780',
    address: '१२/३, गंगा विहार, ज्ञानपुर, उत्तर प्रदेश – २२१३०४',
  };
  return doc;
}

export function sampleBiodata(lang: Lang): BiodataDocument {
  return lang === 'hi' ? sampleHi() : sampleEn();
}

/** Photo used by the lab (a derived, already-shipped image; nothing is uploaded). */
export const SAMPLE_PHOTO_URL = '/images/home/hero-couple.webp';
export const SAMPLE_PHOTO_PRINT_URL = '/images/home/hero-couple-print.jpg';

/** "Today" for the lab, so the derived age (and therefore the page) never changes. */
export const SAMPLE_TODAY = new Date(2026, 10, 30);
