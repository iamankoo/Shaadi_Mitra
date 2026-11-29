import { isValidIsoDate } from '../state/validate';

/**
 * Completed years between an ISO `yyyy-mm-dd` date of birth and `today` (local calendar date).
 * A 29 February birthday counts as reached on 1 March in non-leap years.
 * Returns null for an empty/invalid date or a date in the future.
 */
export function ageFromDob(dob: string, today: Date = new Date()): number | null {
  if (!isValidIsoDate(dob)) return null;
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  const ty = today.getFullYear();
  const tm = today.getMonth() + 1;
  const td = today.getDate();
  if (y > ty || (y === ty && (m > tm || (m === tm && d > td)))) return null;
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

/** Formats an ISO date as dd/mm/yyyy (the common Indian biodata convention). */
export function formatDob(dob: string): string {
  if (!isValidIsoDate(dob)) return '';
  const [y, m, d] = dob.split('-');
  return `${d}/${m}/${y}`;
}
