/**
 * An object URL for the photo stored in IndexedDB (nothing leaves the device). Reloads when the
 * photo is added, replaced or removed, and always releases the previous URL.
 */
import { useEffect, useState } from 'preact/hooks';
import { biodata, loadPhoto, photoVersion } from '../../state/store';

export interface PhotoUrl {
  url: string | null;
  /** The document says there is a photo, but it could not be read. */
  unavailable: boolean;
}

const NONE: PhotoUrl = { url: null, unavailable: false };

export function usePhotoUrl(): PhotoUrl {
  const has = biodata.value.personal.hasPhoto;
  const version = photoVersion.value;
  const [state, setState] = useState<PhotoUrl>(NONE);

  useEffect(() => {
    if (!has) {
      setState(NONE);
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    void loadPhoto().then((blob) => {
      if (cancelled) return;
      if (!blob) {
        setState({ url: null, unavailable: true });
        return;
      }
      url = URL.createObjectURL(blob);
      setState({ url, unavailable: false });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [has, version]);

  return has ? state : NONE;
}
