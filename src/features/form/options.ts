/**
 * Preset choices for religion and complexion (each also offers "Other" with free text).
 * The document keeps the label the user picked (in the UI language of that moment) or the text
 * they typed, plus how it was chosen. A picked preset is shown in whatever language is needed —
 * the form in the UI language, the biodata in the biodata language (owner decision Q-P5-5) —
 * without rewriting the stored value. Typed text, and old values whose origin is unknown, are
 * never translated.
 */
import { dictionaries } from '../../i18n';
import type { ChoiceSource, Lang } from '../../state/schema';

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

/** The preset whose English or Hindi label is exactly this text, else null. */
function exactPreset(group: OptionGroup, value: string): string | null {
  const id = matchOption(group, value);
  return id && (value === optionLabel(group, id, 'en') || value === optionLabel(group, id, 'hi')) ? id : null;
}

/** The preset a value stands for — only when the user picked it from the list. */
export function presetOf(group: OptionGroup, value: string, source: ChoiceSource | undefined): string | null {
  return source === 'preset' ? exactPreset(group, value) : null;
}

/**
 * For a value saved without a record of how it was chosen: the preset it happens to equal. It may
 * have been picked or typed — nothing in an old draft can tell — so it is never translated.
 */
export function ambiguousPreset(group: OptionGroup, value: string, source: ChoiceSource | undefined): string | null {
  return source === undefined ? exactPreset(group, value) : null;
}

/** The word to print: a picked preset in the requested language; anything else exactly as stored. */
export function displayChoice(group: OptionGroup, value: string, source: ChoiceSource | undefined, lang: Lang): string {
  const id = presetOf(group, value, source);
  return id ? optionLabel(group, id, lang) : value;
}
