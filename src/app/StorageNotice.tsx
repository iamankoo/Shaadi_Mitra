import { useSignal } from '@preact/signals';
import { loadOutcome, photoError, storageStatus, strings } from '../state/store';

/** Non-blocking notices about saving/restoring (architecture.md §5.3). */
export function StorageNotice() {
  const dismissed = useSignal<string | null>(null);
  const t = strings.value;

  let key: keyof typeof t.storage | null = null;
  if (storageStatus.value === 'readonly') key = 'tooNew';
  else if (storageStatus.value === 'unavailable') key = 'unavailable';
  else if (storageStatus.value === 'quota') key = 'quota';
  else if (photoError.value) key = 'photoUnavailable';
  else if (loadOutcome.value === 'corrupt') key = 'corrupt';
  else if (loadOutcome.value === 'expired') key = 'expired';

  if (!key || dismissed.value === key) return null;
  const message = t.storage[key];
  return (
    <div class="notice notice--warning" role="status" aria-live="polite">
      <span>{message}</span>{' '}
      <button type="button" onClick={() => (dismissed.value = key)}>
        {t.common.dismiss}
      </button>
    </div>
  );
}
