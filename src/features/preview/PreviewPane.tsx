/**
 * The live preview: the real A4 page, uniformly scaled to the space available (never reflowed),
 * with the app's messages about it *outside* the document. It renders straight from the store,
 * so it follows every change to the form, the design, the biodata language and the photo.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { format, getDictionary, htmlLang } from '../../i18n';
import { hasUserContent } from '../../state/schema';
import { biodata, strings, uiLanguage } from '../../state/store';
import { getTemplate } from '../../templates/registry';
import { announce } from '../form/useStepForm';
import { usePhotoUrl } from '../photo/usePhotoUrl';
import { BiodataPage } from './BiodataPage';
import { buildContent, entriesById } from './content';
import { PAGE_PX, previewScale } from './fit';
import { fitReport, reportFit } from './state';
import './preview.css';

export function PreviewPane({ desktop }: { desktop: boolean }) {
  const t = strings.value;
  const ui = uiLanguage.value;
  const doc = biodata.value;
  const template = getTemplate(doc.templateId);
  const photo = usePhotoUrl();
  const [broken, setBroken] = useState<string | null>(null);
  const photoUrl = photo.url !== broken ? photo.url : null;
  const photoMissing = doc.personal.hasPhoto && (photo.unavailable || (photo.url !== null && photo.url === broken));
  const fit = fitReport.value;

  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setScale(previewScale(el.clientWidth, desktop ? window.innerHeight - 190 : null));
    };
    measure();
    let pending = 0;
    // Deferred a frame so the resulting size change never re-enters the observer callback.
    const later = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(later);
    observer.observe(el);
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
      window.removeEventListener('resize', later);
    };
  }, [desktop]);

  // Entry names in the language of the app (the person fixing them reads the form).
  const names = getDictionary(ui).form.labels as Record<string, string>;
  const beyond = fit.beyond.map((id) => names[id] ?? id).join(', ');
  // The complete text of whatever does not fit, read from the document on every render.
  const cut = fit.overflow ? entriesById(buildContent(doc), fit.beyond) : [];

  useEffect(() => {
    if (fit.overflow) announce(t.preview.tooLongTitle);
  }, [fit.overflow]);

  return (
    <section class="preview" aria-labelledby="preview-title">
      <div class="preview__head">
        <h2 id="preview-title">{t.preview.heading}</h2>
        <p class="preview__design">{template.name[ui]}</p>
      </div>

      {fit.overflow && (
        <div class="preview__warning" data-testid="overflow-warning">
          <strong>{t.preview.tooLongTitle}</strong>
          <p>{format(t.preview.tooLongBody, { fields: beyond })}</p>
          <dl class="preview__full" data-testid="overflow-values">
            {cut.map((r) => (
              <div key={r.id} data-field={r.id}>
                <dt>{names[r.id] ?? r.id}</dt>
                <dd lang={htmlLang[doc.outputLanguage]}>{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {!fit.overflow && fit.step < 1 && (
        <p class="preview__note" data-testid="fit-note">
          {t.preview.reduced}
        </p>
      )}
      {photoMissing && (
        <p class="preview__note preview__note--problem" data-testid="photo-missing">
          {t.preview.photoUnavailable}
        </p>
      )}
      {!hasUserContent(doc) && <p class="preview__note">{t.preview.empty}</p>}

      <div ref={frame} class="preview__frame">
        <div class="preview__sheet" data-testid="preview-sheet" style={{ width: `${PAGE_PX.width * scale}px`, height: `${PAGE_PX.height * scale}px` }}>
          <div class="preview__scaler" style={{ transform: `scale(${scale})` }}>
            <BiodataPage doc={doc} template={template} photoUrl={photoUrl} onFit={reportFit} onPhotoError={() => setBroken(photo.url)} />
          </div>
        </div>
      </div>
    </section>
  );
}
