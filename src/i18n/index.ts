import type { Lang } from '../state/schema';
import { en, type Dictionary } from './locales/en';
import { hi } from './locales/hi';

export type { Dictionary };

export const dictionaries: Readonly<Record<Lang, Dictionary>> = { en, hi };

export function getDictionary(lang: Lang): Dictionary {
  return dictionaries[lang];
}

/** Replaces `{name}` placeholders: format('{age} years', { age: 27 }) → '27 years'. */
export function format(template: string, vars: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** BCP-47 tag for the `lang` attribute (affects hyphenation, fonts and screen readers). */
export const htmlLang: Readonly<Record<Lang, string>> = { en: 'en-IN', hi: 'hi-IN' };
