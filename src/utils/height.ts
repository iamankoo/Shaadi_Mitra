import type { Height, Lang } from '../state/schema';

const UNITS: Record<Lang, { feet: string; inches: string }> = {
  en: { feet: 'ft', inches: 'in' },
  hi: { feet: 'फुट', inches: 'इंच' },
};

/** "5 ft 8 in" / "5 फुट 8 इंच"; inches omitted when 0; '' when unset. Digits stay as entered. */
export function formatHeight(height: Height, lang: Lang): string {
  if (height.feet === null) return '';
  const u = UNITS[lang];
  const inches = height.inches ?? 0;
  return inches === 0 ? `${height.feet} ${u.feet}` : `${height.feet} ${u.feet} ${inches} ${u.inches}`;
}

/** Height in centimetres (rounded), for display alongside feet/inches if needed. */
export function heightToCm(height: Height): number | null {
  if (height.feet === null) return null;
  return Math.round((height.feet * 12 + (height.inches ?? 0)) * 2.54);
}
