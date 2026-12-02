/**
 * Preset choices for religion and complexion (each also offers "Other" with free text).
 * The value kept in the document is the label the user picked (in the UI language of that
 * moment) or the text they typed — never an internal id — because values print exactly as
 * entered (owner decision D4). Recognising a preset therefore accepts either language's label,
 * so switching the UI language keeps the same option selected without rewriting the value.
 */
import { dictionaries } from '../../i18n';
import type { Lang } from '../../state/schema';

export const OPTION_GROUPS = {
  religions: ['hindu', 'muslim', 'sikh', 'christian', 'jain', 'buddhist', 'parsi'],
  complexions: ['veryFair', 'fair', 'wheatish', 'wheatishBrown', 'dark'],
} as const;

export type OptionGroup = keyof typeof OPTION_GROUPS;

export function optionLabel(group: OptionGroup, id: string, lang: Lang): string {
  return (dictionaries[lang].form[group] as Record<string, string>)[id] ?? id;
}

/** The preset id whose English or Hindi label equals `value` (ignoring case/space), else null. */
export function matchOption(group: OptionGroup, value: string): string | null {
  const v = value.trim().toLowerCase();
  if (v === '') return null;
  for (const id of OPTION_GROUPS[group]) {
    if (optionLabel(group, id, 'en').toLowerCase() === v || optionLabel(group, id, 'hi').toLowerCase() === v) return id;
  }
  return null;
}
