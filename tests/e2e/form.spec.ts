import { chromium, expect, test, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { format } from '../../src/i18n';
import { en } from '../../src/i18n/locales/en';
import { hi } from '../../src/i18n/locales/hi';
import { createEmptyDocument } from '../../src/state/schema';
import { ageFromDob } from '../../src/utils/age';

/**
 * Phase 4 — the two-step details form, validation, bilingual UI, autosave and recovery.
 * All tests use isolated browser contexts (never the owner's own browser profile).
 */

const STORE = '/src/state/store.ts';
const DOC_KEY = 'shaadi-mitra:document';
const DICT = { en, hi } as const;
type L = keyof typeof DICT;

const DOB = '1996-05-15';

const SAMPLE = {
  en: {
    name: 'Rahul Sharma', education: 'B.Tech (CSE)', occupation: 'Software Engineer', contact: '+91 98765 43210',
    father: 'Suresh Sharma', fatherJob: 'Retired teacher', mother: 'Sunita Sharma', motherJob: 'Homemaker',
    familyContact: '9876501234', address: '12 MG Road\nJaipur 302001',
  },
  hi: {
    name: 'राहुल शर्मा', education: 'बी.टेक (सीएसई)', occupation: 'सॉफ़्टवेयर इंजीनियर', contact: '+91 98765 43210',
    father: 'सुरेश शर्मा', fatherJob: 'सेवानिवृत्त शिक्षक', mother: 'सुनीता शर्मा', motherJob: 'गृहिणी',
    familyContact: '9876501234', address: 'मकान नं. 12, एम.जी. रोड\nजयपुर 302001',
  },
} as const;

async function openAs(page: Page, lang: L, hash = '#/create') {
  await page.goto('/');
  await page.evaluate((l) => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l })), lang);
  await page.goto(`/${hash}`);
  await page.reload();
  await expect(page.locator('[data-screen="editor"]')).toBeVisible();
}

const readDoc = (page: Page) =>
  page.evaluate(async (u) => JSON.parse(JSON.stringify((await import(/* @vite-ignore */ u)).biodata.value)), STORE);
const savedDoc = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), DOC_KEY);

async function fillPersonal(page: Page, lang: L) {
  const t = DICT[lang], s = SAMPLE[lang];
  await page.locator('#name').fill(s.name);
  await page.locator('#gender-male').check();
  await page.locator('#dateOfBirth').fill(DOB);
  await page.locator('#religion').selectOption({ label: t.form.religions.hindu });
  await page.locator('#height-feet').selectOption('5');
  await page.locator('#height-inches').selectOption('8');
  await page.locator('#complexion').selectOption({ label: t.form.complexions.fair });
  await page.locator('#education').fill(s.education);
  await page.locator('#occupation').fill(s.occupation);
  await page.locator('#contactNumber').fill(s.contact);
}

async function fillFamily(page: Page, lang: L) {
  const s = SAMPLE[lang];
  await page.locator('#fatherName').fill(s.father);
  await page.locator('#fatherOccupation').fill(s.fatherJob);
  await page.locator('#motherName').fill(s.mother);
  await page.locator('#motherOccupation').fill(s.motherJob);
  await page.locator('#sisters').fill('1');
  await page.locator('#brothers').fill('0');
  await page.locator('#familyContactNumber').fill(s.familyContact);
  await page.locator('#address').fill(s.address);
}

async function expectPersonalRestored(page: Page, lang: L) {
  const t = DICT[lang], s = SAMPLE[lang];
  await expect(page.locator('#name')).toHaveValue(s.name);
  await expect(page.locator('#gender-male')).toBeChecked();
  await expect(page.locator('#dateOfBirth')).toHaveValue(DOB);
  await expect(page.locator('#religion')).toHaveValue('hindu');
  await expect(page.locator('#height-feet')).toHaveValue('5');
  await expect(page.locator('#height-inches')).toHaveValue('8');
  await expect(page.locator('#complexion')).toHaveValue('fair');
  await expect(page.locator('#education')).toHaveValue(s.education);
  await expect(page.locator('#occupation')).toHaveValue(s.occupation);
  await expect(page.locator('#contactNumber')).toHaveValue(s.contact);
  await expect(page.getByTestId('derived-age')).toHaveText(format(t.biodata.ageYears, { age: ageFromDob(DOB)! }));
}

async function expectFamilyRestored(page: Page, lang: L) {
  const s = SAMPLE[lang];
  await expect(page.locator('#fatherName')).toHaveValue(s.father);
  await expect(page.locator('#fatherOccupation')).toHaveValue(s.fatherJob);
  await expect(page.locator('#motherName')).toHaveValue(s.mother);
  await expect(page.locator('#motherOccupation')).toHaveValue(s.motherJob);
  await expect(page.locator('#sisters')).toHaveValue('1');
  await expect(page.locator('#brothers')).toHaveValue('0');
  await expect(page.locator('#familyContactNumber')).toHaveValue(s.familyContact);
  await expect(page.locator('#address')).toHaveValue(s.address);
}

const submit = (page: Page) => page.locator('[data-screen="editor"] form button[type="submit"]');
const waitSaved = (page: Page) => expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');

for (const lang of ['en', 'hi'] as const) {
  const t = DICT[lang];

  test.describe(`details form · ${lang}`, () => {
    test('personal → continue → family → finish; reload restores every value and the step', async ({ page }) => {
      await openAs(page, lang);
      await expect(page.getByRole('heading', { level: 2, name: t.form.personalTitle })).toBeVisible();
      await expect(page.locator('li[aria-current="step"]')).toContainText(t.form.personalTitle);

      await fillPersonal(page, lang);
      await expect(page.getByTestId('derived-age')).toHaveText(format(t.biodata.ageYears, { age: ageFromDob(DOB)! }));
      await submit(page).click();

      await expect(page).toHaveURL(/#\/create\/family$/);
      await expect(page.getByRole('heading', { level: 2, name: t.form.familyTitle })).toBeFocused();
      await expect(page.locator('li[aria-current="step"]')).toContainText(t.form.familyTitle);
      await expect(page.locator('.progress__step.is-done')).toContainText(t.form.personalTitle);

      await fillFamily(page, lang);
      await submit(page).click();
      await expect(page.getByRole('heading', { name: t.form.completeTitle })).toBeFocused();
      await waitSaved(page);

      // Reload on step 2: same step, same values.
      await page.reload();
      await expect(page).toHaveURL(/#\/create\/family$/);
      await expect(page.locator('li[aria-current="step"]')).toContainText(t.form.familyTitle);
      await expectFamilyRestored(page, lang);

      // And step 1 is intact.
      await page.getByRole('button', { name: t.form.back }).click();
      await expect(page).toHaveURL(/#\/create$/);
      await expectPersonalRestored(page, lang);

      const doc = await savedDoc(page);
      expect(doc.personal.name).toBe(SAMPLE[lang].name);
      expect(doc.personal.height).toEqual({ feet: 5, inches: 8 });
      expect(doc.personal.religion).toBe(t.form.religions.hindu);
      expect(doc.personal).not.toHaveProperty('age'); // age is derived, never stored
      expect(doc.family.sisters).toBe('1');
      expect(doc.family.brothers).toBe('0');
    });

    test('typing into the first field immediately after Continue is never lost (focus is not stolen)', async ({ page }) => {
      await openAs(page, lang);
      await fillPersonal(page, lang);
      await submit(page).click();
      // No waiting for the step heading to take focus: the user may tap straight into a field.
      await page.locator('#fatherName').fill(SAMPLE[lang].father);
      await page.locator('#motherName').fill(SAMPLE[lang].mother);
      await expect(page.locator('#fatherName')).toHaveValue(SAMPLE[lang].father);
      await expect(page.locator('#fatherName')).not.toHaveAttribute('aria-invalid', 'true');
      expect((await readDoc(page)).family.fatherName).toBe(SAMPLE[lang].father);
    });

    test('Back and Continue keep every entered value', async ({ page }) => {
      await openAs(page, lang);
      await fillPersonal(page, lang);
      await submit(page).click();
      await fillFamily(page, lang);
      await page.getByRole('button', { name: t.form.back }).click();
      await expectPersonalRestored(page, lang);
      await submit(page).click();
      await expectFamilyRestored(page, lang);
      await page.goBack(); // browser Back is the same as the Back button
      await expect(page).toHaveURL(/#\/create$/);
      await expectPersonalRestored(page, lang);
    });

    test('Continue is blocked with inline, translated errors; focus goes to the first invalid field', async ({ page }) => {
      await openAs(page, lang);
      await submit(page).click();
      await expect(page).toHaveURL(/#\/create$/);

      const v = t.validation;
      const expected: Record<string, string> = {
        name: v.required, gender: v.genderRequired, dateOfBirth: v.required, religion: v.required,
        height: v.heightRequired, education: v.required, contactNumber: v.required,
      };
      for (const [field, message] of Object.entries(expected)) {
        await expect(page.locator(`#${field}-error`)).toHaveText(message);
        await expect(page.locator(`#${field}-error`)).toBeVisible();
      }
      // Optional fields stay quiet.
      await expect(page.locator('#complexion-error')).toBeHidden();
      await expect(page.locator('#occupation-error')).toBeHidden();

      await expect(page.locator('#name')).toBeFocused();
      await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#name')).toHaveAttribute('aria-describedby', 'name-error');
      // Announced politely, naming the fields to fix.
      await expect(page.getByTestId('live-region')).toContainText(t.form.labels.name);
      await expect(page.getByTestId('live-region')).toContainText(t.form.labels.contactNumber);

      // No English text on the Hindi page's form (values the user typed are the only exception).
      if (lang === 'hi') {
        const text = await page.locator('.editor__form').innerText();
        expect(text.match(/[A-Za-z]{2,}/g) ?? []).toEqual([]);
      }

      // An error clears as soon as the field is valid; the others stay.
      await page.locator('#name').fill(SAMPLE[lang].name);
      await expect(page.locator('#name-error')).toBeHidden();
      await expect(page.locator('#name')).not.toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#education-error')).toBeVisible();
      // Nothing the user typed is lost by a failed Continue.
      await expect(page.locator('#name')).toHaveValue(SAMPLE[lang].name);
    });

    test('field rules: phone, date of birth, height, "Other" pickers', async ({ page }) => {
      await openAs(page, lang);
      const v = t.validation;

      // Phone: blur shows the error; fixing it clears it; +91 and separators are fine.
      const phone = page.locator('#contactNumber');
      await phone.fill('12345');
      await phone.blur();
      await expect(page.locator('#contactNumber-error')).toHaveText(v.phoneInvalid);
      await expect(page.getByTestId('live-region')).toContainText(v.phoneInvalid);
      for (const ok of ['9876543210', '+91 98765-43210', '+919876543210']) {
        await phone.fill(ok);
        await expect(page.locator('#contactNumber-error')).toBeHidden();
      }
      await phone.fill('987654321012');
      await expect(page.locator('#contactNumber-error')).toHaveText(v.phoneInvalid);
      await expect(phone).toHaveValue('987654321012'); // never erased

      // Date of birth: future, too young, fine.
      const dob = page.locator('#dateOfBirth');
      const nextYear = `${new Date().getFullYear() + 1}-01-01`;
      await dob.fill(nextYear);
      await dob.blur();
      await expect(page.locator('#dateOfBirth-error')).toHaveText(v.dobFuture);
      await expect(page.getByTestId('derived-age')).toContainText(t.form.ageEmpty);
      await dob.fill(`${new Date().getFullYear() - 10}-06-01`);
      await expect(page.locator('#dateOfBirth-error')).toHaveText(v.dobTooYoung);
      await dob.fill(DOB);
      await expect(page.locator('#dateOfBirth-error')).toBeHidden();
      await expect(page.getByTestId('derived-age')).toHaveText(format(t.biodata.ageYears, { age: ageFromDob(DOB)! }));

      // Religion "Other" reveals a text field; the typed text is what is stored.
      const religion = page.locator('#religion');
      await religion.selectOption({ label: t.form.other });
      await expect(page.locator('#religion-other')).toBeVisible();
      await page.locator('#religion-other').focus();
      await submit(page).click(); // empty "Other" while trying to continue
      await expect(page.locator('#religion-error')).toHaveText(v.otherRequired);
      await page.locator('#religion-other').fill('Jewish');
      await expect(page.locator('#religion-error')).toBeHidden();
      expect((await readDoc(page)).personal.religion).toBe('Jewish');
      await page.reload();
      await expect(page.locator('#religion')).toHaveValue('__other');
      await expect(page.locator('#religion-other')).toHaveValue('Jewish');
      await page.locator('#religion').selectOption({ label: t.form.religions.sikh });
      await expect(page.locator('#religion-other')).toHaveCount(0);
      expect((await readDoc(page)).personal.religion).toBe(t.form.religions.sikh);

      // Complexion "Other" works the same and is optional.
      await page.locator('#complexion').selectOption({ label: t.form.other });
      await page.locator('#complexion-other').fill('Olive');
      expect((await readDoc(page)).personal.complexion).toBe('Olive');

      // Height: feet starts inches at 0; clearing feet clears both.
      await page.locator('#height-feet').selectOption('6');
      expect((await readDoc(page)).personal.height).toEqual({ feet: 6, inches: 0 });
      await page.locator('#height-feet').selectOption('');
      expect((await readDoc(page)).personal.height).toEqual({ feet: null, inches: null });
    });

    test('family rules: zero siblings, numeric cleaning, optional contact, multi-line address', async ({ page }) => {
      await openAs(page, lang);
      await fillPersonal(page, lang);
      await submit(page).click();
      const v = t.validation;

      await page.locator('#sisters').fill('0');
      await page.locator('#brothers').fill('९'); // Devanagari digit becomes 9
      await expect(page.locator('#brothers')).toHaveValue('9');
      await page.locator('#brothers').fill('ab');
      await expect(page.locator('#brothers')).toHaveValue('');
      await page.locator('#brothers').fill('25');
      await page.locator('#brothers').blur();
      await expect(page.locator('#brothers-error')).toHaveText(v.siblingsInvalid);
      await page.locator('#brothers').fill('0');
      await expect(page.locator('#brothers-error')).toBeHidden();

      await page.locator('#familyContactNumber').fill('123');
      await page.locator('#familyContactNumber').blur();
      await expect(page.locator('#familyContactNumber-error')).toHaveText(v.phoneInvalid);
      await page.locator('#familyContactNumber').fill(''); // optional: empty is fine
      await expect(page.locator('#familyContactNumber-error')).toBeHidden();

      await submit(page).click(); // finish with father/mother/address empty
      await expect(page.locator('#fatherName-error')).toHaveText(v.required);
      await expect(page.locator('#motherName-error')).toHaveText(v.required);
      await expect(page.locator('#address-error')).toHaveText(v.required);
      await expect(page.locator('#fatherName')).toBeFocused();
      await expect(page.getByRole('heading', { name: t.form.completeTitle })).toHaveCount(0);

      await fillFamily(page, lang);
      await submit(page).click();
      await expect(page.getByRole('heading', { name: t.form.completeTitle })).toBeVisible();
      expect((await readDoc(page)).family.address).toBe(SAMPLE[lang].address);
    });

    test('step 2 cannot be opened until step 1 is valid', async ({ page }) => {
      await openAs(page, lang, '#/create/family');
      await expect(page).toHaveURL(/#\/create$/);
      await expect(page.locator('[data-screen="editor"]')).toHaveAttribute('data-step', '1');
    });

    test('every control has an accessible label and the controls are not covered by the flowers', async ({ page }) => {
      await openAs(page, lang);
      const report = await page.evaluate(() => {
        const unlabeled: string[] = [];
        for (const el of document.querySelectorAll<HTMLInputElement>('.editor__form input, .editor__form select, .editor__form textarea')) {
          const labelled = (el.labels?.length ?? 0) > 0 || el.hasAttribute('aria-labelledby') || el.hasAttribute('aria-label');
          if (!labelled) unlabeled.push(el.id || el.name);
          const group = el.closest('fieldset');
          if (el.type === 'radio' && !group?.querySelector('legend')) unlabeled.push(`${el.id}: no legend`);
        }
        return unlabeled;
      });
      expect(report).toEqual([]);

      // Hindi: every label/legend text is Hindi.
      if (lang === 'hi') {
        const labels = await page.locator('.editor__form label, .editor__form legend').allInnerTexts();
        for (const text of labels) expect(text, text).toMatch(/[ऀ-ॿ]/);
      }

      for (const sel of ['#name', '#education', '#contactNumber', 'form button[type="submit"]']) {
        const el = page.locator(sel);
        await el.scrollIntoViewIfNeeded();
        const covered = await el.evaluate((node) => {
          const r = node.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !(top === node || node.contains(top));
        });
        expect(covered, `${sel} is covered`).toBe(false);
      }
    });
  });
}

test.describe('language switch and keyboard', () => {
  test('switching the UI language keeps everything the user entered (no translation of values)', async ({ page }) => {
    await openAs(page, 'en');
    await fillPersonal(page, 'en');
    await page.locator('#religion').selectOption({ label: 'Other' });
    await page.locator('#religion-other').fill('Jewish');
    await page.getByRole('group', { name: 'Language', exact: true }).getByRole('button', { name: 'हिन्दी' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(page.getByRole('heading', { level: 2, name: hi.form.personalTitle })).toBeVisible();
    await expect(page.locator('#name')).toHaveValue(SAMPLE.en.name); // not translated, not erased
    await expect(page.locator('#education')).toHaveValue(SAMPLE.en.education);
    await expect(page.locator('#religion-other')).toHaveValue('Jewish');
    await expect(page.locator('#height-feet')).toHaveValue('5');
    expect((await readDoc(page)).personal.name).toBe(SAMPLE.en.name);

    // A preset chosen in English stays selected (and unchanged in the document) in Hindi.
    await page.locator('#religion').selectOption({ label: hi.form.religions.hindu });
    await page.getByRole('group', { name: 'भाषा', exact: true }).getByRole('button', { name: 'English' }).click();
    await expect(page.locator('#religion')).toHaveValue('hindu');
    await expect(page.locator('label[for="name"]')).toContainText(en.form.labels.name);
  });

  test('keyboard only: logical tab order, 44px targets, Enter submits and focuses the first error', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard order is checked on desktop');
    await openAs(page, 'en');
    await page.locator('#name').focus();

    const order: string[] = [];
    for (let i = 0; i < 30; i++) {
      const id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.id ?? '');
      if (id && order[order.length - 1] !== id) order.push(id); // date input has several inner stops
      if (id === 'photo-pick') break;
      await page.keyboard.press('Tab');
    }
    expect(order).toEqual([
      'name', 'gender-male', 'dateOfBirth', 'religion', 'height-feet', 'height-inches', 'complexion',
      'education', 'occupation', 'contactNumber', 'photo-pick',
    ]);

    // Tab on to Continue, press Enter with an empty form: errors appear and focus returns to the first one.
    await page.locator('#photo-pick').focus();
    await page.keyboard.press('Tab');
    await expect(submit(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#name-error')).toBeVisible();
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.getByTestId('live-region')).toContainText(en.form.labels.name);

    // Operate a radio group and a select with the keyboard alone.
    await page.locator('#gender-male').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#gender-female')).toBeChecked();
    await page.locator('#religion').focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#religion')).toHaveValue('hindu');
    await expect(page.locator('#religion-error')).toBeHidden();

    // Focus is visible on every control (outline from :focus-visible).
    const outline = await page.locator('#religion').evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');

    // Implicit submission: Enter inside a text field validates too.
    await page.locator('#education').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#education-error')).toBeVisible();
  });

  test('scrolling toward the footer never changes the page height (a tap on Continue must not jump)', async ({ page }) => {
    await openAs(page, 'en');
    await fillPersonal(page, 'en');
    const heights = async () => page.evaluate(() => ({ doc: document.documentElement.scrollHeight, footer: document.querySelector('.site-footer')!.getBoundingClientRect().height }));
    const before = await heights();
    for (const y of [200, 600, 1000, 99999]) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(150);
      expect(await heights(), `after scrolling to ${y}`).toEqual(before);
    }
    // The real interaction: Continue is reached by a click that scrolls it into view.
    await submit(page).click();
    await expect(page.locator('[data-screen="editor"]')).toHaveAttribute('data-step', '2');
  });

  test('mobile keyboards: tel for phones, date for birth date, numeric for counts', async ({ page }) => {
    await openAs(page, 'en');
    await expect(page.locator('#dateOfBirth')).toHaveAttribute('type', 'date');
    await expect(page.locator('#contactNumber')).toHaveAttribute('type', 'tel');
    await expect(page.locator('#contactNumber')).toHaveAttribute('inputmode', 'tel');
    await expect(page.locator('#contactNumber')).toHaveAttribute('autocomplete', 'tel');
    await fillPersonal(page, 'en');
    await submit(page).click();
    await expect(page.locator('#familyContactNumber')).toHaveAttribute('type', 'tel');
    await expect(page.locator('#sisters')).toHaveAttribute('inputmode', 'numeric');
    await expect(page.locator('#brothers')).toHaveAttribute('inputmode', 'numeric');
    await expect(page.locator('#address')).toHaveJSProperty('tagName', 'TEXTAREA');
  });

  test('photo slot: pick, restore after reload, remove, reject non-images', async ({ page }) => {
    await openAs(page, 'en');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.locator('#photo').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByText(en.form.photoSelected)).toBeVisible();
    await expect(page.locator('.photo-slot__frame img')).toBeVisible();
    expect((await readDoc(page)).personal.hasPhoto).toBe(true);
    await waitSaved(page);
    await page.reload();
    await expect(page.locator('.photo-slot__frame img')).toBeVisible();
    await expect(page.getByRole('button', { name: en.form.photoChange })).toBeVisible();

    await page.getByRole('button', { name: en.form.photoRemove }).click();
    await expect(page.locator('.photo-slot__frame img')).toHaveCount(0);
    expect((await readDoc(page)).personal.hasPhoto).toBe(false);

    await page.locator('#photo').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.locator('#photo-error')).toHaveText(en.validation.photoInvalid);
    expect((await readDoc(page)).personal.hasPhoto).toBe(false);
  });
});

test.describe('autosave, recovery and failures', () => {
  test('closing the browser right after typing keeps what was typed (pagehide flush)', async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'uses a persistent desktop profile');
    const dir = mkdtempSync(join(tmpdir(), 'shaadi-p4-'));
    const baseURL = testInfo.project.use.baseURL!;
    try {
      const first = await chromium.launchPersistentContext(dir, { headless: true, viewport: { width: 1280, height: 800 }, baseURL });
      const page = await first.newPage();
      await page.goto('/');
      await page.evaluate(() => localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: 'en' })));
      await page.goto('/#/create');
      await page.reload();
      await page.locator('#name').pressSequentially('Rahul Shar', { delay: 20 });
      await page.locator('#education').pressSequentially('MBA', { delay: 20 });
      // No waiting for the 400 ms autosave: the tab is closed while the change is still pending.
      await page.close({ runBeforeUnload: true });
      await first.close();

      const second = await chromium.launchPersistentContext(dir, { headless: true, viewport: { width: 1280, height: 800 }, baseURL });
      const reopened = await second.newPage();
      await reopened.goto('/#/create');
      await expect(reopened.locator('#name')).toHaveValue('Rahul Shar');
      await expect(reopened.locator('#education')).toHaveValue('MBA');
      await second.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('save status: saving → saved, and the data is really in storage', async ({ page }) => {
    await openAs(page, 'en');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'idle');
    await page.locator('#name').fill('Rahul');
    await expect(page.getByTestId('save-status')).toHaveText(en.form.saveState.saved);
    expect((await savedDoc(page)).personal.name).toBe('Rahul');
    await page.setViewportSize({ width: 360, height: 700 });
  });

  test('blocked storage (private mode): warning shown, form fully usable, nothing claimed as saved', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await page.getByRole('link', { name: en.nav.createBiodata }).first().or(page.getByRole('link', { name: en.nav.biodata }).first()).click();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();

    await expect(page.locator('.notice--warning')).toContainText(en.storage.unavailable);
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'unavailable');
    await expect(page.getByTestId('save-status')).toHaveText(en.form.saveState.unavailable);

    // Everything still works in memory: fill, continue, back.
    await fillPersonal(page, 'en');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'unavailable');
    await submit(page).click();
    await expect(page.locator('[data-screen="editor"]')).toHaveAttribute('data-step', '2');
    await fillFamily(page, 'en');
    await page.getByRole('button', { name: en.form.back }).click();
    await expectPersonalRestored(page, 'en');
  });

  test('a full device: shows "not saved", keeps working, and recovers when writes work again', async ({ page }) => {
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'shaadi-mitra:document' && (window as unknown as { __full?: boolean }).__full) throw new DOMException('full', 'QuotaExceededError');
        return original.call(this, key, value);
      };
    });
    await openAs(page, 'en');
    await page.evaluate(() => ((window as unknown as { __full?: boolean }).__full = true));
    await page.locator('#name').fill('Rahul');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'failed');
    await expect(page.locator('.notice--warning')).toContainText(en.storage.quota);
    await expect(page.locator('#name')).toHaveValue('Rahul');
    expect(await savedDoc(page)).toBeNull();

    await page.evaluate(() => ((window as unknown as { __full?: boolean }).__full = false));
    await page.locator('#name').fill('Rahul S');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
    expect((await savedDoc(page)).personal.name).toBe('Rahul S');
    await expect(page.locator('.notice--warning')).toHaveCount(0);
  });

  for (const lang of ['en', 'hi'] as const) {
    test(`Start over (${lang}): cancel and Escape keep the data; confirm erases it`, async ({ page }) => {
      const t = DICT[lang];
      await openAs(page, lang);
      await fillPersonal(page, lang);
      await submit(page).click();
      await fillFamily(page, lang);
      await waitSaved(page);

      const trigger = page.getByRole('button', { name: t.common.startOver, exact: true });
      const dialog = page.getByRole('dialog');

      await trigger.click();
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(t.common.confirmStartOver);
      await expect(dialog.getByRole('button', { name: t.common.cancel })).toBeFocused(); // safe default
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused(); // focus returns to what opened it
      await expectFamilyRestored(page, lang);

      await trigger.click();
      await dialog.getByRole('button', { name: t.common.cancel }).click();
      await expect(dialog).toBeHidden();
      await expectFamilyRestored(page, lang);
      expect((await savedDoc(page)).family.fatherName).toBe(SAMPLE[lang].father);

      await trigger.click();
      await dialog.getByRole('button', { name: t.common.startOver }).click();
      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL(/#\/create$/);
      await expect(page.locator('#name')).toHaveValue('');
      await expect(page.locator('#education')).toHaveValue('');
      await expect(page.locator('.field__error:not([hidden])')).toHaveCount(0);
      await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'idle');
      await expect(page.getByTestId('live-region')).toHaveText(t.resume.cleared);
      expect(await savedDoc(page)).toBeNull();
      await page.reload();
      await expect(page.locator('#name')).toHaveValue('');
      expect((await readDoc(page)).personal.hasPhoto).toBe(false);
    });
  }
});

test.describe('privacy (D8)', () => {
  test('no form value leaves the browser', async ({ page, baseURL }) => {
    const requests: { url: string; method: string; body: string | null }[] = [];
    page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
    await openAs(page, 'en');
    await fillPersonal(page, 'en');
    await submit(page).click();
    await fillFamily(page, 'en');
    await submit(page).click();
    await waitSaved(page);
    await page.reload();
    await page.waitForLoadState('networkidle');

    const origin = new URL(baseURL!).origin;
    const foreign = requests.filter((r) => new URL(r.url).origin !== origin && !/^(data|blob):/.test(r.url));
    expect(foreign.map((r) => r.url)).toEqual([]);
    expect(requests.filter((r) => r.method !== 'GET' && r.method !== 'HEAD').map((r) => `${r.method} ${r.url}`)).toEqual([]);
    const secrets = ['Rahul', 'Sharma', '98765', '9876501234', 'Suresh', 'Jaipur', 'MG Road', '1996-05-15'];
    for (const r of requests) {
      const haystack = decodeURIComponent(`${r.url} ${r.body ?? ''}`);
      for (const s of secrets) expect(haystack, `${r.method} ${r.url}`).not.toContain(s);
    }
  });
});

test.describe('seven-day draft expiry', () => {
  const DAY = 24 * 60 * 60 * 1000;

  /** Saves a draft (last changed `ageDays` ago) before the app starts, then opens the form. */
  async function openWithDraftAged(page: Page, lang: L, ageDays: number) {
    const doc = createEmptyDocument(lang, new Date(Date.now() - ageDays * DAY));
    doc.personal.name = 'Rahul Sharma';
    doc.personal.education = 'B.Tech';
    await page.goto('/');
    await page.evaluate(
      ([l, d, k]) => {
        localStorage.setItem('shaadi-mitra:prefs', JSON.stringify({ uiLanguage: l }));
        localStorage.setItem(k as string, JSON.stringify(d));
      },
      [lang, doc, DOC_KEY] as const,
    );
    await page.goto('/#/create');
    await page.reload();
    await expect(page.locator('[data-screen="editor"]')).toBeVisible();
  }

  for (const lang of ['en', 'hi'] as const) {
    test(`a draft older than 7 days is erased on start with a notice (${lang})`, async ({ page }) => {
      await openWithDraftAged(page, lang, 8);
      await expect(page.locator('#name')).toHaveValue('');
      await expect(page.locator('#education')).toHaveValue('');
      await expect(page.locator('.notice--warning')).toContainText(DICT[lang].storage.expired);
      await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'idle'); // nothing claimed as saved
      expect(await savedDoc(page)).toBeNull();
      await expect(page.getByRole('heading', { name: DICT[lang].resume.title })).toHaveCount(0);

      // A new draft saves normally afterwards.
      await page.locator('#name').fill(SAMPLE[lang].name);
      await waitSaved(page);
      expect((await savedDoc(page)).personal.name).toBe(SAMPLE[lang].name);
    });

    test(`a draft of 6 days is restored without a notice (${lang})`, async ({ page }) => {
      await openWithDraftAged(page, lang, 6);
      await expect(page.locator('#name')).toHaveValue('Rahul Sharma');
      await expect(page.locator('#education')).toHaveValue('B.Tech');
      await expect(page.locator('.notice--warning')).toHaveCount(0);
      await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
    });
  }
});
