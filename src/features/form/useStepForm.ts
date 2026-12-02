/**
 * Validation behaviour shared by both form steps:
 *  - an error is shown once its field was left (blur) or after the user tried to continue;
 *  - it updates/clears as soon as the value becomes valid (errors are recomputed from the
 *    document on every render, so nothing can go stale);
 *  - leaving a field with an error, or trying to continue, is announced in the live region;
 *  - on a failed continue, focus moves to the first invalid control.
 */
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { format } from '../../i18n';
import type { ErrorKey } from '../../state/formValidation';
import { strings } from '../../state/store';
import { errorMessage } from './fields';

/** Text for the polite live region (one per screen, rendered by EditorScreen). */
export const liveMessage = signal('');

export function announce(message: string): void {
  // Clear first so an identical message is announced again.
  liveMessage.value = '';
  queueMicrotask(() => {
    liveMessage.value = message;
  });
}

export function useStepForm<K extends string>(compute: () => Partial<Record<K, ErrorKey>>, order: readonly K[]) {
  const [touched, setTouched] = useState<ReadonlySet<K>>(() => new Set());
  const [attempted, setAttempted] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const root = useRef<HTMLFormElement>(null);

  const errors = compute();
  const label = (k: K): string => (strings.value.form.labels as Record<string, string>)[k] ?? k;

  const shown = (k: K): ErrorKey | null => (attempted || touched.has(k) ? (errors[k] ?? null) : null);

  const onBlur = (k: K) => () => {
    setTouched((prev) => (prev.has(k) ? prev : new Set(prev).add(k)));
    const fresh = compute()[k];
    if (fresh) announce(`${label(k)}: ${errorMessage(fresh)}`);
  };

  /** Marks everything as attempted; returns true when the step is valid. */
  const attempt = (): boolean => {
    setAttempted(true);
    const fresh = compute();
    const invalid = order.filter((k) => fresh[k] !== undefined);
    if (invalid.length === 0) return true;
    announce(format(strings.value.form.errorsToCheck, { fields: invalid.map(label).join(', ') }));
    setFocusTick((n) => n + 1);
    return false;
  };

  // After the errors are rendered, focus the first invalid control (DOM order = field order).
  useEffect(() => {
    if (focusTick === 0) return;
    const first = root.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!first) return;
    (first.matches('input, select, textarea') ? first : first.querySelector<HTMLElement>('input, select, textarea') ?? first).focus();
  }, [focusTick]);

  return { root, errors, shown, onBlur, attempt };
}
