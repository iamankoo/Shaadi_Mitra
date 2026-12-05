import { expect, test, type Page } from '@playwright/test';
import { format } from '../../src/i18n';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { TEMPLATE_IDS, type BiodataDocument, type Lang } from '../../src/state/schema';
import { TEMPLATES, contentRect } from '../../src/templates/registry';
import { ageFromDob } from '../../src/utils/age';
import { OPTION_GROUPS } from '../../src/features/form/options';
import { maximalDoc, minimalDoc } from './helpers/biodata';

/** Phase 5 — the four templates and the live A4 preview. Isolated browser contexts only. */

const DICT = { en, hi } as const;
const DOC_KEY = 'shaadi-mitra:document';
const STORE = '/src/state/store.ts';
const PNG_A = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG_B = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const png = (data: string, name = 'me.png') => ({ name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });

async function open(page: Page, ui: Lang, doc?: BiodataDocument, hash = '#/create') {
  await page.goto('/');
  await page.evaluate(
    ([l, d, k]) => {
      localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l }));
      if (d) localStorage.setItem(k as string, JSON.stringify(d));
    },
    [ui, doc ?? null, DOC_KEY] as const,
  );
  await page.goto(`/${hash}`);
  await page.reload();
  await expect(page.locator('[data-biodata-page]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

const sheet = (page: Page) => page.locator('[data-biodata-page]');
const value = (page: Page, row: string) => sheet(page).locator(`[data-row="${row}"] .bio__text`);
const content = (page: Page) => page.locator('[data-bio-content]');
const readDoc = (page: Page) => page.evaluate(async (u) => JSON.parse(JSON.stringify((await import(/* @vite-ignore */ u)).biodata.value)), STORE);

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;
async function showPreview(page: Page) {
  if (!isDesktop(page)) await page.locator('#tab-preview').click();
  await expect(sheet(page)).toBeVisible();
}
async function showForm(page: Page) {
  if (!isDesktop(page)) await page.locator('#tab-form').click();
}

/**
 * Changes a control the way typing does and reads the preview in the very next animation frame —
 * the Phase 5 synchronisation requirement. Returns what the preview shows then.
 */
async function nextFrame(page: Page, control: string, next: string, read: string): Promise<string> {
  return page.evaluate(
    async ([selector, v, target]) => {
      const el = document.querySelector(selector!) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(r));
      return document.querySelector(target!)?.textContent ?? '(missing)';
    },
    [control, next, read] as const,
  );
}
const row = (id: string) => `[data-biodata-page] [data-row="${id}"] .bio__text`;

/** Everything printed lies inside the template's safe area (measured in the unscaled page). */
async function outsideSafeArea(page: Page): Promise<string[]> {
  return content(page).evaluate((box) => {
    const b = box.getBoundingClientRect();
    return [...box.querySelectorAll('.bio__title, .bio__heading, .bio__label, .bio__text, .bio__photo-frame')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < b.left - 0.6 || r.right > b.right + 0.6 || r.top < b.top - 0.6 || r.bottom > b.bottom + 0.6;
      })
      .map((el) => `${el.className}: ${(el.textContent ?? '').slice(0, 30)}`);
  });
}

for (const lang of ['en', 'hi'] as const) {
  const t = DICT[lang];

  test.describe(`live preview · ${lang}`, () => {
    test('completing the form builds the biodata: every value, translated labels, derived age', async ({ page }) => {
      await open(page, lang);
      await expect(page.getByText(t.preview.empty)).toBeAttached();
      await page.locator('#name').fill('Rahul Sharma');
      await page.locator('#gender-male').check();
      await page.locator('#dateOfBirth').fill('1996-05-15');
      await page.locator('#religion').selectOption({ label: t.form.religions.hindu });
      await page.locator('#height-feet').selectOption('5');
      await page.locator('#height-inches').selectOption('8');
      await page.locator('#complexion').selectOption({ label: t.form.complexions.fair });
      await page.locator('#education').fill('B.Tech');
      await page.locator('#occupation').fill('Engineer');
      await page.locator('#contactNumber').fill('+91 98765 43210');
      await page.locator('form button[type="submit"]').click();
      await expect(page.getByRole('heading', { level: 2, name: t.form.familyTitle })).toBeFocused();
      await page.locator('#fatherName').fill('Suresh Sharma');
      await page.locator('#fatherOccupation').fill('Teacher');
      await page.locator('#motherName').fill('Sunita Sharma');
      await page.locator('#sisters').fill('0');
      await page.locator('#brothers').fill('2');
      await page.locator('#familyContactNumber').fill('9876501234');
      await page.locator('#address').fill('12 MG Road\nJaipur 302001');
      await showPreview(page);

      const L = t.biodata;
      await expect(sheet(page)).toHaveAttribute('lang', lang === 'hi' ? 'hi-IN' : 'en-IN');
      await expect(sheet(page).locator('.bio__title')).toHaveText(L.title);
      await expect(sheet(page).locator('.bio__heading')).toHaveText([L.sections.personal, L.sections.family, L.sections.contact]);
      const expected: Record<string, string> = {
        name: 'Rahul Sharma',
        gender: L.genderValues.male,
        dateOfBirth: '15/05/1996',
        age: format(L.ageYears, { age: ageFromDob('1996-05-15')! }),
        religion: t.form.religions.hindu,
        complexion: t.form.complexions.fair,
        education: 'B.Tech',
        occupation: 'Engineer',
        contactNumber: '+91 98765 43210',
        fatherName: 'Suresh Sharma',
        fatherOccupation: 'Teacher',
        motherName: 'Sunita Sharma',
        sisters: '0',
        brothers: '2',
        familyContactNumber: '9876501234',
      };
      for (const [id, v] of Object.entries(expected)) {
        await expect(value(page, id)).toHaveText(v);
        await expect(sheet(page).locator(`[data-row="${id}"] .bio__label`)).toHaveText(L.fields[id as 'name']);
      }
      await expect(value(page, 'address')).toHaveText('12 MG Road\nJaipur 302001', { useInnerText: true });
      // The empty optional field is simply absent.
      await expect(sheet(page).locator('[data-row="motherOccupation"]')).toHaveCount(0);
      expect(await outsideSafeArea(page)).toEqual([]);
    });

    test('the preview follows every kind of change within one animation frame', async ({ page }) => {
      await open(page, lang, maximalDoc(lang));
      expect(await nextFrame(page, '#name', 'Meera', row('name'))).toBe('Meera');
      expect(await nextFrame(page, '#education', 'Ph.D.', row('education'))).toBe('Ph.D.');
      expect(await nextFrame(page, '#religion', 'sikh', row('religion'))).toBe(t.form.religions.sikh);
      expect(await nextFrame(page, '#height-feet', '6', row('height'))).toContain('6');
      expect(await nextFrame(page, '#dateOfBirth', '1990-01-01', row('age'))).toBe(format(t.biodata.ageYears, { age: ageFromDob('1990-01-01')! }));
      expect(await nextFrame(page, '#contactNumber', '9000000001', row('contactNumber'))).toBe('9000000001');
      // Emptying a field removes its line.
      expect(await nextFrame(page, '#occupation', '', row('occupation'))).toBe('(missing)');

      await page.locator('form button[type="submit"]').click();
      await expect(page.locator('#fatherName')).toBeAttached();
      expect(await nextFrame(page, '#fatherName', 'Mahesh', row('fatherName'))).toBe('Mahesh');
      expect(await nextFrame(page, '#sisters', '3', row('sisters'))).toBe('3');
      expect(await nextFrame(page, '#familyContactNumber', '9000000002', row('familyContactNumber'))).toBe('9000000002');
      expect(await nextFrame(page, '#address', 'Pune', row('address'))).toBe('Pune');

      // Biodata language and design.
      const other: Lang = lang === 'en' ? 'hi' : 'en';
      const title = await page.evaluate(async (tag) => {
        (document.querySelector(`.editor__lang[lang="${tag}"]`) as HTMLElement).click();
        await new Promise((done) => requestAnimationFrame(done));
        return document.querySelector('[data-biodata-page] .bio__title')!.textContent;
      }, other === 'hi' ? 'hi-IN' : 'en-IN');
      expect(title).toBe(DICT[other].biodata.title);
      const shown = await page.evaluate(async () => {
        (document.querySelector('input[name="template"][value="template-4"]') as HTMLElement).click();
        await new Promise((done) => requestAnimationFrame(done));
        return document.querySelector('[data-biodata-page]')!.getAttribute('data-template');
      });
      expect(shown).toBe('template-4');
    });

    test('switching designs keeps every value; the choice and data survive a reload', async ({ page }) => {
      await open(page, lang, maximalDoc(lang));
      const data = async () => {
        const d = await readDoc(page);
        return JSON.stringify([d.personal, d.family, d.outputLanguage]);
      };
      const before = await data();
      const printed = await sheet(page).locator('.bio__text').allTextContents();
      const picker = page.getByRole('radiogroup', { name: t.editor.templateHeading });
      await expect(picker.getByRole('radio')).toHaveCount(4);
      for (const template of [...TEMPLATES].reverse()) {
        await picker.locator(`[data-template="${template.id}"]`).click();
        await expect(picker.getByRole('radio', { name: template.name[lang], exact: true })).toBeChecked();
        await expect(page.getByTestId('entry-template-name')).toHaveText(template.name[lang]);
        await expect(sheet(page)).toHaveAttribute('data-template', template.id);
        await expect(sheet(page).locator('.bio__bg')).toHaveAttribute('src', template.art.screen);
        expect(await sheet(page).locator('.bio__text').allTextContents()).toEqual(printed);
        expect(await data()).toBe(before);
      }
      await picker.locator('[data-template="template-3"]').click();
      await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
      await page.reload();
      await expect(sheet(page)).toHaveAttribute('data-template', 'template-3');
      await expect(picker.getByRole('radio', { name: TEMPLATES[2]!.name[lang], exact: true })).toBeChecked();
      expect(await data()).toBe(before);
    });

    test('long names and addresses stay inside the safe area of every design', async ({ page }) => {
      await open(page, lang, maximalDoc(lang));
      await page.locator('#photo').setInputFiles(png(PNG_A));
      await expect(sheet(page).locator('.bio__photo')).toBeAttached();
      for (const template of TEMPLATES) {
        await page.locator(`.template-picker [data-template="${template.id}"]`).click();
        await showPreview(page);
        await expect(content(page)).toHaveAttribute('data-overflow', 'false');
        expect(await outsideSafeArea(page), template.id).toEqual([]);
        // The content box is exactly the registry's safe area, on an exact A4 page.
        const mm = await sheet(page).evaluate((p) => {
          const page_ = p.getBoundingClientRect();
          const box = p.querySelector('[data-bio-content]')!.getBoundingClientRect();
          const k = 210 / page_.width;
          return { ratio: page_.width / page_.height, x: (box.left - page_.left) * k, y: (box.top - page_.top) * k, width: box.width * k, height: box.height * k };
        });
        const r = contentRect(template);
        expect(mm.ratio).toBeCloseTo(210 / 297, 3);
        for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(mm[key] - r[key]), `${template.id} ${key}`).toBeLessThan(0.5);
      }
    });

    test('content too long: smallest readable size, a clear warning naming the entries, nothing deleted', async ({ page }) => {
      await open(page, lang, maximalDoc(lang));
      await page.locator('form button[type="submit"]').click();
      const long = Array.from({ length: 60 }, (_, i) => `Line ${i}`).join('\n').slice(0, 500);
      await page.locator('#address').fill(long);
      await expect(content(page)).toHaveAttribute('data-overflow', 'true');
      await expect(content(page)).toHaveAttribute('data-fit', '0.8'); // 8.8 pt, never smaller
      const size = await sheet(page).locator('.bio__flow').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeCloseTo((8.8 * 96) / 72, 1);
      if (!isDesktop(page)) await expect(page.getByTestId('overflow-flag')).toBeVisible(); // seen from the Form tab
      await showPreview(page);
      const warning = page.getByTestId('overflow-warning');
      await expect(warning).toBeVisible();
      await expect(warning).toContainText(t.preview.tooLongTitle);
      await expect(warning).toContainText(t.form.labels.address);
      // Nothing is removed from the document or the form.
      expect(await value(page, 'address').textContent()).toBe(long);
      expect((await readDoc(page)).family.address).toBe(long);

      await showForm(page);
      await page.locator('#address').fill('Jaipur');
      await expect(content(page)).toHaveAttribute('data-overflow', 'false');
      await expect(warning).toHaveCount(0);
    });
  });
}

test.describe('document rules', () => {
  test('UI language changes never touch the biodata; the biodata language only changes labels', async ({ page }) => {
    await open(page, 'en', maximalDoc('en'));
    const printed = await sheet(page).locator('.bio__text').allTextContents();
    const header = (name: string) => page.getByRole('group', { name, exact: true });
    await header('Language').getByRole('button', { name: 'हिन्दी' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(sheet(page)).toHaveAttribute('lang', 'en-IN'); // existing rule: data entered → biodata language kept
    expect(await sheet(page).locator('.bio__text').allTextContents()).toEqual(printed);

    await page.getByRole('group', { name: hi.editor.languageHeading }).getByRole('button', { name: hi.language.hindi }).click();
    await expect(sheet(page).locator('.bio__title')).toHaveText(hi.biodata.title);
    await expect(value(page, 'name')).toHaveText(maximalDoc('en').personal.name); // value untouched
    await expect(value(page, 'religion')).toHaveText(hi.form.religions.hindu); // picked preset: translated (Q-P5-5)
    await expect(value(page, 'gender')).toHaveText(hi.biodata.genderValues.female); // predefined: translated

    await header('भाषा').getByRole('button', { name: 'English' }).click();
    await page.getByRole('group', { name: en.editor.languageHeading }).getByRole('button', { name: 'English' }).click();
    expect(await sheet(page).locator('.bio__text').allTextContents()).toEqual(printed);
  });

  test('only filled fields are printed, and the page adds no heading to the app outline', async ({ page }) => {
    await open(page, 'en', minimalDoc('en'));
    await expect(sheet(page).locator('[data-row]')).toHaveCount(5); // name, gender, DOB, age, father
    await expect(sheet(page).locator('[data-section]')).toHaveCount(2); // no empty Contact section
    await expect(sheet(page).locator('h1, h2, h3')).toHaveCount(0);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('photo: shown when stored, refreshed when replaced, removed, and a broken one is reported', async ({ page }) => {
    await open(page, 'en', minimalDoc('en'));
    await expect(sheet(page).locator('[data-bio-photo]')).toHaveCount(0);
    await page.locator('#photo').setInputFiles(png(PNG_A));
    const inPage = sheet(page).locator('.bio__photo');
    const inForm = page.locator('.photo-slot__frame img');
    await expect(inPage).toHaveAttribute('src', /^blob:/);
    const first = [await inPage.getAttribute('src'), await inForm.getAttribute('src')];

    await page.locator('#photo').setInputFiles(png(PNG_B, 'other.png')); // hasPhoto stays true
    await expect(inPage).not.toHaveAttribute('src', first[0]!);
    await expect(inForm).not.toHaveAttribute('src', first[1]!);

    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
    await page.reload();
    await expect(inPage).toHaveAttribute('src', /^blob:/);

    await page.getByRole('button', { name: en.form.photoRemove }).click();
    await expect(sheet(page).locator('[data-bio-photo]')).toHaveCount(0);

    await page.locator('#photo').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await expect(page.getByTestId('photo-missing')).toHaveText(en.preview.photoUnavailable);
    await expect(sheet(page).locator('[data-bio-photo]')).toHaveCount(0);
    await expect(value(page, 'name')).toHaveText('Aditi Sharma');
  });

  test('Start over empties the preview', async ({ page }) => {
    await open(page, 'en', maximalDoc('en', 'template-2'));
    await page.getByRole('button', { name: en.common.startOver, exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: en.common.startOver }).click();
    await expect(sheet(page).locator('[data-row]')).toHaveCount(0);
    await expect(page.getByText(en.preview.empty)).toBeAttached();
  });
});

test.describe('layout and navigation', () => {
  test('split view from 1024 px; Form / Preview tabs below, keeping step and typing', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await open(page, 'en', maximalDoc('en'));
    await expect(page.getByRole('tablist', { name: en.preview.tabsLabel })).toHaveCount(0);
    await expect(page.locator('#name')).toBeVisible();
    await expect(sheet(page)).toBeVisible();
    const boxes = async () => ({ form: (await page.locator('#panel-form').boundingBox())!, preview: (await page.locator('#panel-preview').boundingBox())! });
    const split = await boxes();
    expect(split.preview.x).toBeGreaterThanOrEqual(split.form.x + split.form.width);

    await page.setViewportSize({ width: 1023, height: 800 });
    const tabs = page.getByRole('tablist', { name: en.preview.tabsLabel });
    await expect(tabs).toBeVisible();
    await expect(page.locator('#name')).toBeVisible();
    await expect(sheet(page)).toBeHidden();

    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator('form button[type="submit"]').click();
    await page.locator('#fatherOccupation').fill('Half typed');
    await page.locator('#motherName').fill('');
    await page.locator('#motherName').blur();
    await expect(page.locator('#motherName-error')).toBeVisible();
    await tabs.getByRole('tab', { name: en.preview.previewTab }).click();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#fatherOccupation')).toBeHidden();
    await expect(value(page, 'fatherOccupation')).toHaveText('Half typed');
    await expect(tabs.getByRole('tab', { name: en.preview.previewTab })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('ArrowLeft'); // arrow keys move between the tabs
    await expect(tabs.getByRole('tab', { name: en.preview.formTab })).toBeFocused();
    await expect(page.locator('#fatherOccupation')).toHaveValue('Half typed');
    await expect(page.locator('#motherName-error')).toBeVisible(); // error state survived
    await expect(page.locator('[data-screen="editor"]')).toHaveAttribute('data-step', '2');
  });

  test('the phone preview is the whole A4 page: uniform scale, scrollable, no sideways scrolling', async ({ page }) => {
    for (const [width, height] of [[320, 640], [412, 915]] as const) {
      await page.setViewportSize({ width, height });
      await open(page, 'hi', maximalDoc('hi', 'template-4'));
      await showPreview(page);
      const box = (await page.getByTestId('preview-sheet').boundingBox())!;
      expect(box.width / box.height).toBeCloseTo(210 / 297, 3);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      // Internal layout is the 210 mm one, whatever the screen: only the transform differs.
      expect(await sheet(page).evaluate((el) => (el as HTMLElement).offsetWidth)).toBe(794);
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      const bottom = (await page.getByTestId('preview-sheet').boundingBox())!;
      expect(bottom.y + bottom.height).toBeLessThanOrEqual(height);
    }
  });

  test('browser Back and Forward move between steps with the preview intact', async ({ page }) => {
    await open(page, 'en', maximalDoc('en', 'template-2'));
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/#\/create\/family$/);
    await page.locator('#address').fill('Udaipur');
    await page.goBack();
    await expect(page).toHaveURL(/#\/create$/);
    await expect(value(page, 'address')).toHaveText('Udaipur');
    await page.goForward();
    await expect(page.locator('#address')).toHaveValue('Udaipur');
    await expect(sheet(page)).toHaveAttribute('data-template', 'template-2');
  });

  test('autosave still works with the preview open', async ({ page }) => {
    await open(page, 'en');
    await page.locator('#name').fill('Saved Person');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
    await page.reload();
    await expect(page.locator('#name')).toHaveValue('Saved Person');
    await expect(value(page, 'name')).toHaveText('Saved Person');
  });

  test('nothing typed or uploaded leaves the browser', async ({ page, baseURL }) => {
    const requests: { url: string; method: string; body: string | null }[] = [];
    page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
    await open(page, 'en', maximalDoc('en'));
    await page.locator('#photo').setInputFiles(png(PNG_A));
    await page.locator('#name').fill('Secret Person');
    for (const id of TEMPLATE_IDS) await page.locator(`.template-picker [data-template="${id}"]`).click();
    await showPreview(page);
    await page.waitForLoadState('networkidle');
    const origin = new URL(baseURL!).origin;
    expect(requests.filter((r) => new URL(r.url).origin !== origin && !/^(data|blob):/.test(r.url)).map((r) => r.url)).toEqual([]);
    expect(requests.filter((r) => !['GET', 'HEAD'].includes(r.method))).toEqual([]);
    for (const r of requests.filter((x) => !x.url.startsWith('blob:'))) {
      const text = decodeURIComponent(`${r.url} ${r.body ?? ''}`);
      for (const secret of ['Secret Person', 'Rathore', '98765', 'Gyanpur']) expect(text).not.toContain(secret);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Owner review: Q-P5-4 (overflow never loses anything) and Q-P5-5 (preset translation)
// ---------------------------------------------------------------------------------------------

const savedRaw = (page: Page) => page.evaluate((k) => localStorage.getItem(k), DOC_KEY);
const waitSaved = (page: Page) => expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');

/** A saved draft with three entries far too long for one page. */
function overflowingDoc(lang: Lang) {
  const d = maximalDoc(lang, 'template-4');
  const hiText = lang === 'hi';
  d.personal.education = (hiText ? 'विश्वविद्यालय से उच्च शिक्षा, ' : 'Higher studies at the university, ').repeat(16).slice(0, 500);
  // Many lines (possible in a saved draft): everything from here down no longer fits.
  d.family.motherOccupation = Array.from({ length: 40 }, (_, i) => `${hiText ? 'कार्य' : 'Role'} ${i}`).join('\n').slice(0, 500);
  d.family.address = Array.from({ length: 40 }, (_, i) => `${hiText ? 'पता पंक्ति' : 'Address line'} ${i}`).join('\n').slice(0, 500);
  return d;
}

for (const lang of ['en', 'hi'] as const) {
  const t = DICT[lang];

  test.describe(`overflow keeps everything accessible · ${lang}`, () => {
    test('11 pt when it fits; smaller sizes before any warning', async ({ page }) => {
      await open(page, lang, minimalDoc(lang));
      await expect(content(page)).toHaveAttribute('data-fit', '1');
      await expect(content(page)).toHaveAttribute('data-overflow', 'false');
      await expect(page.getByTestId('overflow-warning')).toHaveCount(0);
      await expect(page.getByTestId('fit-note')).toHaveCount(0);

      await open(page, lang, maximalDoc(lang));
      await page.locator('form button[type="submit"]').click();
      const base = maximalDoc(lang).family.address;
      let reduced = false;
      for (let extra = 1; extra <= 40 && !reduced; extra++) {
        await page.locator('#address').fill(base + '\nx'.repeat(extra));
        const fit = Number(await content(page).getAttribute('data-fit'));
        const over = await content(page).getAttribute('data-overflow');
        expect(over, 'a smaller size must be tried before warning').toBe('false');
        reduced = fit < 1;
        if (reduced) expect(fit).toBeGreaterThanOrEqual(0.8);
      }
      expect(reduced).toBe(true);
      await expect(page.getByTestId('fit-note')).toHaveText(t.preview.reduced);
      await expect(page.getByTestId('overflow-warning')).toHaveCount(0);
      expect(await outsideSafeArea(page)).toEqual([]);
    });

    test('several entries too long: each is named and shown in full, outside the page; stored values untouched', async ({ page }) => {
      const doc = overflowingDoc(lang);
      await open(page, lang, doc);
      await expect(content(page)).toHaveAttribute('data-overflow', 'true');
      await expect(content(page)).toHaveAttribute('data-fit', '0.8');
      await showPreview(page);
      const warning = page.getByTestId('overflow-warning');
      await expect(warning).toBeVisible();
      await expect(warning).toContainText(t.preview.tooLongTitle);

      const list = page.getByTestId('overflow-values');
      const fields = await list.locator('[data-field]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.field!));
      expect(fields).toEqual(expect.arrayContaining(['motherOccupation', 'address']));
      expect(fields.length).toBeGreaterThanOrEqual(3);
      // Every entry that is cut on the page — and only those — is listed.
      const cutOnPage = await content(page).evaluate((box) => {
        const limit = box.getBoundingClientRect().bottom;
        return [...box.querySelectorAll<HTMLElement>('[data-entry]')].filter((el) => el.getBoundingClientRect().bottom > limit + 0.4).map((el) => el.dataset.entry!);
      });
      expect(fields).toEqual(cutOnPage);
      const stored = { ...doc.personal, ...doc.family } as unknown as Record<string, string>;
      for (const id of fields) {
        await expect(list.locator(`[data-field="${id}"] dt`)).toHaveText(t.form.labels[id as 'address']);
        await expect(warning).toContainText(t.form.labels[id as 'address']);
        const shown = await list.locator(`[data-field="${id}"] dd`).evaluate((el) => el.textContent);
        if (id in stored && typeof stored[id] === 'string' && !['gender', 'dateOfBirth', 'religion', 'complexion'].includes(id)) expect(shown, id).toBe(stored[id]);
        await expect(list.locator(`[data-field="${id}"] dd`)).toBeVisible();
        // Nothing hides part of the text: the element is as tall as its content.
        expect(await list.locator(`[data-field="${id}"] dd`).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      }

      // The warning never covers or distorts the page; no sideways scrolling.
      const w = (await warning.boundingBox())!;
      const sheetBox = (await page.getByTestId('preview-sheet').boundingBox())!;
      expect(w.y + w.height).toBeLessThanOrEqual(sheetBox.y + 0.5);
      expect(sheetBox.width / sheetBox.height).toBeCloseTo(210 / 297, 3);
      // …nor the preview heading above it, nor the form beside it.
      const head = (await page.locator('.preview__head').boundingBox())!;
      expect(w.y).toBeGreaterThanOrEqual(head.y + head.height - 0.5);
      if (isDesktop(page)) {
        const form = (await page.locator('#panel-form').boundingBox())!;
        expect(w.x).toBeGreaterThanOrEqual(form.x + form.width);
      }
      // The page itself keeps its exact 210 × 297 mm layout.
      expect(await sheet(page).evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight])).toEqual([794, 1123]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

      // Reload: nothing was rewritten or shortened.
      const before = await savedRaw(page);
      await page.reload();
      await expect(content(page)).toHaveAttribute('data-overflow', 'true');
      expect(await savedRaw(page)).toBe(before);
      const kept = JSON.parse(before!);
      expect(kept.family.address).toBe(doc.family.address);
      expect(kept.family.motherOccupation).toBe(doc.family.motherOccupation);
      expect(kept.personal.education).toBe(doc.personal.education);
    });

    test('a saved draft longer than the form allows is never shortened', async ({ page }) => {
      const doc = maximalDoc(lang);
      const education = `${(lang === 'hi' ? 'उच्च शिक्षा, ' : 'Higher studies, ').repeat(90)}END`;
      const address = `${Array.from({ length: 90 }, (_, i) => `${lang === 'hi' ? 'पता पंक्ति' : 'Address line'} ${i}`).join('\n')}\nEND`;
      expect(Math.min(education.length, address.length)).toBeGreaterThan(1000);
      doc.personal.education = education;
      doc.family.address = address;
      await open(page, lang, doc);
      const raw = await savedRaw(page);
      expect(JSON.parse(raw!)).toEqual(doc);
      await expect(page.locator('#education')).toHaveValue(education);
      await expect(content(page)).toHaveAttribute('data-overflow', 'true');
      expect(await value(page, 'education').textContent()).toBe(education);
      await showPreview(page);
      expect(await page.getByTestId('overflow-values').locator('[data-field="address"] dd').textContent()).toBe(address);
      expect(await savedRaw(page), 'loading and previewing writes nothing back').toBe(raw);

      // Editing is the user's own act: the browser removes only what they delete.
      await showForm(page);
      await page.locator('#education').focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Backspace');
      await expect(page.locator('#education')).toHaveValue(education.slice(0, -1));
      await page.locator('form button[type="submit"]').click();
      await expect(page.locator('#education-error')).toBeVisible(); // asked to shorten; nothing is cut for them
      await expect(page.locator('#education')).toHaveValue(education.slice(0, -1));
      await waitSaved(page);
      await page.reload();
      await expect(page.locator('#education')).toHaveValue(education.slice(0, -1));
      const kept = JSON.parse((await savedRaw(page))!);
      expect(kept.personal.education).toBe(education.slice(0, -1));
      expect(kept.family.address).toBe(address);
    });

    test('editing until it fits removes the warning; the warning is in view in either layout', async ({ page }) => {
      await open(page, lang, overflowingDoc(lang));
      await expect(content(page)).toHaveAttribute('data-overflow', 'true');
      if (isDesktop(page)) {
        // Split view: editing at the bottom of the form, the warning stays on screen.
        const headingClear = async () => {
          const title = (await page.getByTestId('overflow-warning').locator('strong').boundingBox())!;
          const header = (await page.locator('.app-header').boundingBox())!;
          expect(title.y, 'warning heading below the header').toBeGreaterThanOrEqual(header.y + header.height);
          expect(title.y + title.height).toBeLessThanOrEqual(page.viewportSize()!.height);
        };
        await page.locator('#contactNumber').scrollIntoViewIfNeeded();
        await headingClear();
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await headingClear(); // even at the very end of the page
        // …and the column scrolls so the end of the page is reachable.
        await page.locator('#panel-preview').evaluate((el) => (el.scrollTop = el.scrollHeight));
        const end = await page.locator('#panel-preview').evaluate((el) => el.scrollTop + el.clientHeight - el.scrollHeight);
        expect(Math.abs(end)).toBeLessThanOrEqual(1);
      } else {
        await expect(page.getByTestId('overflow-flag')).toBeVisible();
        await showPreview(page);
        await expect(page.getByTestId('overflow-warning')).toBeVisible();
        await showForm(page);
      }
      await page.locator('#education').fill('B.Tech');
      await page.locator('form button[type="submit"]').click();
      await page.locator('#motherOccupation').fill('Teacher');
      await page.locator('#address').fill('Jaipur');
      await expect(content(page)).toHaveAttribute('data-overflow', 'false');
      await expect(page.getByTestId('overflow-warning')).toHaveCount(0);
      await expect(page.getByTestId('overflow-values')).toHaveCount(0);
      await expect(page.getByTestId('overflow-flag')).toHaveCount(0);
      await expect(page.locator('#panel-preview.builder__preview--long')).toHaveCount(0);
    });
  });

  test.describe(`preset translation · interface ${lang}`, () => {
    test('every religion and complexion preset prints in the chosen biodata language', async ({ page }) => {
      await open(page, lang, minimalDoc(lang));
      const biodataLanguage = (l: Lang) => page.locator(`.editor__lang[lang="${l === 'hi' ? 'hi-IN' : 'en-IN'}"]`).click();
      for (const [group, field] of [['religions', 'religion'], ['complexions', 'complexion']] as const) {
        for (const id of OPTION_GROUPS[group]) {
          await page.locator(`#${field}`).selectOption(id);
          const stored = (await readDoc(page)).personal[field];
          expect(stored).toBe((t.form[group] as Record<string, string>)[id]);
          for (const out of ['en', 'hi'] as const) {
            await biodataLanguage(out);
            await expect(value(page, field)).toHaveText((DICT[out].form[group] as Record<string, string>)[id]!);
            await expect(page.locator(`#${field}`)).toHaveValue(id); // same option selected
            expect((await readDoc(page)).personal[field], 'stored value untouched').toBe(stored);
          }
        }
      }
    });

    test('"Other" text prints exactly as typed in both languages, even if it equals a preset', async ({ page }) => {
      await open(page, lang, minimalDoc(lang));
      await page.locator('#religion').selectOption('__other');
      await page.locator('#religion-other').fill('Hindu');
      await page.locator('#complexion').selectOption('__other');
      await page.locator('#complexion-other').fill('Olive  tone');
      const check = async () => {
        for (const out of ['hi-IN', 'en-IN']) {
          await page.locator(`.editor__lang[lang="${out}"]`).click();
          expect(await value(page, 'religion').textContent()).toBe('Hindu');
          expect(await value(page, 'complexion').textContent()).toBe('Olive  tone');
        }
        await expect(page.locator('#religion')).toHaveValue('__other');
        await expect(page.locator('#religion-other')).toHaveValue('Hindu');
      };
      await check();
      await page.locator('.editor__lang[lang="hi-IN"]').click();
      await waitSaved(page);
      await page.reload();
      await check();
      // The header's interface language changes neither the values nor the biodata language (Q-P5-6).
      const language = await sheet(page).getAttribute('lang');
      await page.locator('.lang-switch__option').nth(lang === 'en' ? 1 : 0).click();
      if ((await page.locator('html').getAttribute('lang')) === (lang === 'en' ? 'en-IN' : 'hi-IN')) await page.locator('.lang-switch__option').nth(lang === 'en' ? 0 : 1).click();
      await expect(page.locator('html')).toHaveAttribute('lang', lang === 'en' ? 'hi-IN' : 'en-IN');
      await expect(sheet(page)).toHaveAttribute('lang', language!);
      expect(await value(page, 'religion').textContent()).toBe('Hindu');
      expect((await readDoc(page)).personal.religion).toBe('Hindu');
    });

    test('an old draft value that equals a preset is kept as written, explained, and translated only if picked', async ({ page }) => {
      // What the Phase 4 release saved: text only, whether picked or typed.
      const out: Lang = lang === 'en' ? 'hi' : 'en';
      const doc = minimalDoc(out);
      const stored = DICT[lang].form.religions.sikh; // a label in the other language than the biodata
      doc.personal.religion = stored;
      doc.personal.complexion = 'Dusky olive';
      await open(page, lang, doc);
      const raw = await savedRaw(page);
      await expect(value(page, 'religion')).toHaveText(stored);
      await expect(value(page, 'complexion')).toHaveText('Dusky olive');
      await expect(page.locator('#religion')).toHaveValue('__other');
      await expect(page.locator('#religion-other')).toHaveValue(stored);
      await expect(page.getByTestId('religion-saved')).toHaveText(format(t.form.legacyChoice, { option: t.form.religions.sikh }));
      await expect(page.getByTestId('complexion-saved')).toHaveCount(0); // plainly custom: nothing ambiguous

      // Switching either language, and reloading, changes nothing.
      for (const l of ['en-IN', 'hi-IN', out === 'hi' ? 'hi-IN' : 'en-IN']) {
        await page.locator(`.editor__lang[lang="${l}"]`).click();
        await expect(value(page, 'religion')).toHaveText(stored);
      }
      await waitSaved(page);
      await page.reload();
      await expect(value(page, 'religion')).toHaveText(stored);
      expect(JSON.parse((await savedRaw(page))!).personal).toEqual(JSON.parse(raw!).personal);

      // The user decides: picking the option from the list makes it a preset.
      await page.locator('#religion').selectOption('sikh');
      await expect(page.getByTestId('religion-saved')).toHaveCount(0);
      await expect(value(page, 'religion')).toHaveText(DICT[out].form.religions.sikh);
      await waitSaved(page);
      await page.reload();
      await expect(page.locator('#religion')).toHaveValue('sikh');
      await expect(value(page, 'religion')).toHaveText(DICT[out].form.religions.sikh);
    });

    test('an old draft value in the same language prints the same, and editing it keeps it as typed text', async ({ page }) => {
      const doc = minimalDoc(lang);
      doc.personal.religion = t.form.religions.hindu;
      await open(page, lang, doc);
      await expect(value(page, 'religion')).toHaveText(t.form.religions.hindu);
      await page.locator('#religion-other').fill(t.form.religions.hindu + ' ');
      await page.locator('#religion-other').fill(t.form.religions.hindu);
      await expect(page.getByTestId('religion-saved')).toHaveCount(0); // now known to be typed
      await page.locator(`.editor__lang[lang="${lang === 'en' ? 'hi-IN' : 'en-IN'}"]`).click();
      await expect(value(page, 'religion')).toHaveText(t.form.religions.hindu);
    });
  });
}
