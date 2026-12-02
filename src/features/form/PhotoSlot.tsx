/**
 * Optional photo picker (Phase 4: selection only). The chosen picture is stored in IndexedDB by
 * the existing photo store; cropping, zoom and positioning are Phase 6.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { biodata, loadPhoto, photoError, setPhoto, strings } from '../../state/store';
import { errorMessage } from './fields';

const MAX_BYTES = 15 * 1024 * 1024;

export function PhotoSlot() {
  const t = strings.value.form;
  const has = biodata.value.personal.hasPhoto;
  const [src, setSrc] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Show a small preview of what is stored; always release the object URL.
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    if (!has) {
      setSrc(null);
      return;
    }
    void loadPhoto().then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [has]);

  const onPick = async (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const file = el.files?.[0];
    el.value = ''; // allow picking the same file again later
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_BYTES) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    await setPhoto(file);
  };

  const message = invalid ? errorMessage('photoInvalid') : '';
  return (
    <div class="field field--wide photo-slot" data-field="photo">
      <span id="photo-label" class="field__label">
        {t.labels.photo}
        <span class="field__optional"> ({t.optional})</span>
      </span>
      <p id="photo-hint" class="field__hint">
        {t.hints.photo}
      </p>
      <div class="photo-slot__row">
        <div class="photo-slot__frame" aria-hidden="true">
          {src ? <img src={src} alt="" /> : <span class="photo-slot__empty" />}
        </div>
        <div class="photo-slot__actions">
          <input ref={input} id="photo" type="file" accept="image/*" class="visually-hidden" tabIndex={-1} aria-labelledby="photo-label" onChange={onPick} />
          <button id="photo-pick" type="button" class="btn btn--ghost" aria-describedby="photo-hint" onClick={() => input.current?.click()}>
            {has ? t.photoChange : t.photoAdd}
          </button>
          {has && (
            <button type="button" class="btn btn--ghost" onClick={() => void setPhoto(null)}>
              {t.photoRemove}
            </button>
          )}
          {has && !photoError.value && (
            <p class="photo-slot__ok" role="status">
              {t.photoSelected}
            </p>
          )}
        </div>
      </div>
      <p id="photo-error" class="field__error" hidden={!message} role={message ? 'alert' : undefined}>
        {message}
      </p>
    </div>
  );
}
