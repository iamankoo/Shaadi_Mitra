import { dictionaries } from '../i18n';
import type { TemplateId } from '../state/schema';
import type { BiodataTemplate } from './types';

/** Fills in what every template derives from its id: the D19 names and the artwork paths. */
export function defineTemplate(id: TemplateId, spec: Omit<BiodataTemplate, 'id' | 'name' | 'art'>): BiodataTemplate {
  const base = `/images/templates/${id}`;
  return {
    id,
    name: { en: dictionaries.en.templates[id].name, hi: dictionaries.hi.templates[id].name },
    art: { screen: `${base}.webp`, print: `${base}-print.jpg`, thumb: `${base}-thumb.webp` },
    ...spec,
  };
}
