/** Phase 5: what the page prints, the overflow strategy, scaling, and template persistence. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { buildContent } from '../../src/features/preview/content';
import { BASE_FONT_PT, FIT_STEPS, MIN_FONT_PT, PAGE_PX, chooseFit, entriesBeyond, previewScale } from '../../src/features/preview/fit';
import { fitReport, reportFit } from '../../src/features/preview/state';
import { DOC_KEY } from '../../src/storage/local';
import { createPhotoStore } from '../../src/storage/photoStore';
import { TEMPLATE_IDS, createEmptyDocument, type BiodataDocument, type Lang } from '../../src/state/schema';
import { AUTOSAVE_DELAY_MS, biodata, initStore, photoVersion, setPhoto, setTemplate, startOver, updateFamily, updatePersonal } from '../../src/state/store';
import { FakeLifecycle, MemoryStorage } from './helpers';

const TODAY = new Date(2026, 11, 4);

function full(lang: Lang): BiodataDocument {
  const d = createEmptyDocument(lang, TODAY);
  d.personal = {
    ...d.personal,
    name: '  Rahul   SHARMA ',
    gender: 'male',
    dateOfBirth: '1996-05-15',
    religion: 'Hindu',
    height: { feet: 5, inches: 8 },
    complexion: 'गेहुँआ',
    education: 'B.Tech (CSE)',
    occupation: 'Software Engineer',
    contactNumber: '+91 98765-43210',
  };
  d.family = { fatherName: 'Suresh', fatherOccupation: 'Teacher', motherName: 'सुनीता', motherOccupation: 'Homemaker', sisters: '0', brothers: '2', familyContactNumber: '९८७६५०१२३४', address: '12 MG Road\nJaipur 302001' };
  return d;
}
const values = (d: BiodataDocument) => Object.fromEntries(buildContent(d, TODAY).sections.flatMap((s) => s.rows.map((r) => [r.id, r.value])));

describe('page content', () => {
  it('lists every field in order, in three sections', () => {
    const c = buildContent(full('en'), TODAY);
    expect(c.title).toBe('Biodata');
    expect(c.sections.map((s) => [s.id, s.rows.map((r) => r.id)])).toEqual([
      ['personal', ['name', 'gender', 'dateOfBirth', 'age', 'religion', 'height', 'complexion', 'education', 'occupation']],
      ['family', ['fatherName', 'fatherOccupation', 'motherName', 'motherOccupation', 'sisters', 'brothers']],
      ['contact', ['contactNumber', 'familyContactNumber', 'address']],
    ]);
  });

  it('translates headings, labels and structured values with the biodata language', () => {
    for (const [lang, dict] of [['en', en], ['hi', hi]] as const) {
      const c = buildContent(full(lang), TODAY);
      expect(c.title).toBe(dict.biodata.title);
      expect(c.sections.map((s) => s.heading)).toEqual([dict.biodata.sections.personal, dict.biodata.sections.family, dict.biodata.sections.contact]);
      for (const r of c.sections.flatMap((s) => s.rows)) expect(r.label).toBe(dict.biodata.fields[r.id]);
      const v = values(full(lang));
      expect(v.gender).toBe(dict.biodata.genderValues.male);
      expect(v.dateOfBirth).toBe('15/05/1996');
      expect(v.age).toBe(dict.biodata.ageYears.replace('{age}', '30'));
    }
    expect(values(full('hi')).height).toBe('5 फुट 8 इंच');
    expect(values(full('en')).height).toBe('5 ft 8 in');
  });

  it('prints what the user typed — and values of unknown origin — exactly, in either language (D4)', () => {
    for (const lang of ['en', 'hi'] as const) {
      const d = full(lang);
      const v = values(d);
      expect(v.name).toBe('  Rahul   SHARMA ');
      expect(v.religion).toBe('Hindu'); // no record of how it was chosen: as stored
      expect(v.complexion).toBe('गेहुँआ');
      expect(v.contactNumber).toBe('+91 98765-43210');
      expect(v.familyContactNumber).toBe('९८७६५०१२३४');
      expect(v.address).toBe('12 MG Road\nJaipur 302001');
      expect(v.sisters).toBe('0'); // zero is an answer
    }
  });

  it('hides empty and blank fields, and whole sections with nothing in them', () => {
    const d = createEmptyDocument('en', TODAY);
    expect(buildContent(d, TODAY).sections).toEqual([]);
    d.personal.name = 'Priya';
    d.personal.occupation = '   ';
    const c = buildContent(d, TODAY);
    expect(c.sections).toHaveLength(1);
    expect(c.sections[0]!.rows.map((r) => r.id)).toEqual(['name']);
    d.family.address = 'Jaipur';
    expect(buildContent(d, TODAY).sections.map((s) => s.id)).toEqual(['personal', 'contact']);
  });

  it('never shows an age without a valid past date of birth', () => {
    const d = createEmptyDocument('en', TODAY);
    d.personal.dateOfBirth = '2030-01-01';
    expect(values(d)).toEqual({ dateOfBirth: '01/01/2030' });
  });

  it('adds no field beyond the locked list (D3)', () => {
    const ids = buildContent(full('en'), TODAY).sections.flatMap((s) => s.rows.map((r) => r.id));
    expect(ids).toHaveLength(18);
    expect(ids.join()).not.toMatch(/gotra|birthTime|custom/i);
  });
});

describe('overflow strategy', () => {
  it('steps down from 11 pt to no smaller than 8.8 pt', () => {
    expect(BASE_FONT_PT).toBe(11);
    expect(FIT_STEPS[0]).toBe(1);
    expect([...FIT_STEPS]).toEqual([...FIT_STEPS].sort((a, b) => b - a));
    expect(MIN_FONT_PT).toBeCloseTo(8.8, 5);
  });

  it('keeps normal size when everything fits', () => {
    const measure = vi.fn(() => 700);
    expect(chooseFit(measure, 800)).toEqual({ step: 1, overflow: false });
    expect(measure).toHaveBeenCalledTimes(1);
  });

  it('takes the largest step that fits', () => {
    expect(chooseFit((s) => 1000 * s, 905)).toEqual({ step: 0.9, overflow: false });
    expect(chooseFit((s) => 1000 * s, 800)).toEqual({ step: 0.8, overflow: false });
    expect(chooseFit((s) => 800 * s, 800.3)).toEqual({ step: 1, overflow: false }); // rounding slack
  });

  it('reports too long instead of shrinking further', () => {
    const tried: number[] = [];
    const result = chooseFit((s) => {
      tried.push(s);
      return 2000 * s;
    }, 800);
    expect(result).toEqual({ step: 0.8, overflow: true });
    expect(tried).toEqual([...FIT_STEPS]);
  });

  it('names the entries that fall outside, once each, in page order', () => {
    const entries = [
      { id: 'name', bottom: 100 },
      { id: 'address', bottom: 900 },
      { id: 'contactNumber', bottom: 800.2 },
      { id: 'brothers', bottom: 850 },
    ];
    expect(entriesBeyond(entries, 800)).toEqual(['address', 'brothers']);
  });

  it('publishes a fit report only when it changes', () => {
    reportFit({ step: 1, overflow: false, beyond: [] });
    const first = fitReport.value;
    reportFit({ step: 1, overflow: false, beyond: [] });
    expect(fitReport.value).toBe(first);
    reportFit({ step: 0.8, overflow: true, beyond: ['address'] });
    expect(fitReport.value).toEqual({ step: 0.8, overflow: true, beyond: ['address'] });
  });
});

describe('preview scaling', () => {
  it('has the CSS pixel size of A4', () => {
    expect(PAGE_PX.width).toBeCloseTo(793.7, 1);
    expect(PAGE_PX.height).toBeCloseTo(1122.5, 1);
  });

  it('fits the width on phones, never above 1:1', () => {
    expect(previewScale(288, null) * PAGE_PX.width).toBeCloseTo(288, 5);
    expect(previewScale(2000, null)).toBe(1);
  });

  it('also fits the window height in the split view, but stays readable', () => {
    expect(previewScale(600, 700) * PAGE_PX.height).toBeCloseTo(700, 5);
    expect(previewScale(600, 200)).toBe(0.45);
    expect(previewScale(300, 5000)).toBeCloseTo(300 / PAGE_PX.width, 8);
  });
});

describe('template selection and photo changes in the store', () => {
  let dispose: (() => void) | undefined;
  let storage: MemoryStorage;
  const start = () => {
    const life = new FakeLifecycle();
    dispose = initStore({ storage, photoStore: createPhotoStore(new IDBFactory()), lifecycle: { window: life, document: life } });
  };
  beforeEach(() => {
    storage = new MemoryStorage();
  });
  afterEach(() => {
    dispose?.();
    dispose = undefined;
    vi.useRealTimers();
  });

  it('persists the selected template and keeps all data through every switch', () => {
    vi.useFakeTimers();
    start();
    updatePersonal('name', 'Priya');
    updateFamily('address', 'Jaipur');
    const data = () => JSON.stringify([biodata.value.personal, biodata.value.family, biodata.value.outputLanguage]);
    const before = data();
    for (const id of [...TEMPLATE_IDS].reverse()) {
      setTemplate(id);
      expect(biodata.value.templateId).toBe(id);
      expect(data()).toBe(before);
    }
    setTemplate('template-3');
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(JSON.parse(storage.data.get(DOC_KEY)!).templateId).toBe('template-3');
    dispose!();
    start();
    expect(biodata.value.templateId).toBe('template-3');
    expect(biodata.value.personal.name).toBe('Priya');
  });

  it('signals every photo change, including replacing one photo with another', async () => {
    start();
    const v0 = photoVersion.value;
    await setPhoto(new Blob([new Uint8Array([1])], { type: 'image/png' }));
    await setPhoto(new Blob([new Uint8Array([2])], { type: 'image/png' })); // hasPhoto stays true
    expect(photoVersion.value).toBe(v0 + 2);
    await setPhoto(null);
    await startOver();
    expect(photoVersion.value).toBe(v0 + 4);
  });
});
