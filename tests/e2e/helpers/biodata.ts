/** Sample biodata documents shared by the Phase 5 browser tests. All people are fictional. */
import { createEmptyDocument, type BiodataDocument, type Lang, type TemplateId } from '../../../src/state/schema';

/** The least a biodata can sensibly hold. */
export function minimalDoc(lang: Lang, templateId: TemplateId = 'template-1', now = new Date()): BiodataDocument {
  const d = createEmptyDocument(lang, now);
  d.templateId = templateId;
  d.personal = { ...d.personal, name: lang === 'hi' ? 'आदिति शर्मा' : 'Aditi Sharma', gender: 'female', dateOfBirth: '1998-02-14' };
  d.family = { ...d.family, fatherName: lang === 'hi' ? 'श्री रमेश शर्मा' : 'Shri Ramesh Sharma' };
  return d;
}

/** Every field filled, with long but realistic values. */
export function maximalDoc(lang: Lang, templateId: TemplateId = 'template-1', now = new Date()): BiodataDocument {
  const d = createEmptyDocument(lang, now);
  d.templateId = templateId;
  const hi = lang === 'hi';
  d.personal = {
    ...d.personal,
    name: hi ? 'सुश्री प्रियंका ज्योत्स्ना क्षत्रिय सिंह राठौड़' : 'Ms. Priyanka Jyotsna Kshatriya Singh Rathore',
    gender: 'female',
    dateOfBirth: '1996-11-27',
    religion: hi ? 'हिन्दू' : 'Hindu',
    height: { feet: 5, inches: 11 },
    complexion: hi ? 'गेहुँआ सांवला' : 'Wheatish brown',
    religionChoice: 'preset',
    complexionChoice: 'preset',
    education: hi
      ? 'एम.बी.ए. (वित्त एवं विपणन), दिल्ली विश्वविद्यालय; बी.कॉम (ऑनर्स), लखनऊ विश्वविद्यालय'
      : 'M.B.A. (Finance and Marketing), University of Delhi; B.Com (Honours), University of Lucknow',
    occupation: hi ? 'वरिष्ठ प्रबंधक, अंतरराष्ट्रीय वित्तीय सेवाएँ, गुरुग्राम' : 'Senior Manager, International Financial Services, Gurugram',
    contactNumber: '+91 98765 43210',
  };
  d.family = {
    fatherName: hi ? 'श्री रामेश्वर प्रसाद सिंह राठौड़' : 'Shri Rameshwar Prasad Singh Rathore',
    fatherOccupation: hi ? 'सेवानिवृत्त प्राचार्य, राजकीय इंटर कॉलेज' : 'Retired Principal, Government Inter College',
    motherName: hi ? 'श्रीमती विद्यावती देवी राठौड़' : 'Smt. Vidyawati Devi Rathore',
    motherOccupation: hi ? 'गृहिणी एवं सामाजिक कार्यकर्ता' : 'Homemaker and social worker',
    sisters: '2',
    brothers: '1',
    familyContactNumber: '+91 91234 56780',
    address: hi
      ? 'मकान नं. १२/३, श्री कृष्ण कुंज, गंगा विहार कॉलोनी, स्टेशन रोड के पास,\nज्ञानपुर, जिला भदोही, उत्तर प्रदेश - २२१३०४'
      : 'House No. 12/3, Shri Krishna Kunj, Ganga Vihar Colony, near Station Road,\nGyanpur, District Bhadohi, Uttar Pradesh - 221304',
  };
  return d;
}
