/** The four original templates (D6) — exactly these, in gallery order. */
import { DEFAULT_TEMPLATE, type TemplateId } from '../state/schema';
import { template1 } from './template-1';
import { template2 } from './template-2';
import { template3 } from './template-3';
import { template4 } from './template-4';
import type { BiodataTemplate } from './types';

export const TEMPLATES: readonly BiodataTemplate[] = [template1, template2, template3, template4];

export function getTemplate(id: TemplateId): BiodataTemplate {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE)!;
}

export * from './types';
