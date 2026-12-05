/**
 * The real A4 biodata page (210 × 297 mm): the template's artwork as a background layer, with
 * every heading, label and value as live HTML text on top. It is laid out in absolute units and
 * never reflows; the preview only scales it. Built from what both PDF paths support (images,
 * boxes, borders, text — no pseudo-elements, transforms or shadows), so Phase 8 can export it.
 *
 * After each render the text is fitted into the safe area (see fit.ts) before the browser
 * paints, so the preview follows typing within the same frame.
 *
 * Headings are deliberately not <h1>/<h2>: this is a picture of a document inside the app and
 * must not compete with the app's own heading outline.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { htmlLang } from '../../i18n';
import type { BiodataDocument } from '../../state/schema';
import { PAGE, contentRect, type BiodataTemplate } from '../../templates/registry';
import { buildContent, type BiodataSection, type RowId } from './content';
import { chooseFit, entriesBeyond } from './fit';
import './biodata-page.css';

export interface FitReport {
  step: number;
  overflow: boolean;
  /** Entries that do not fit on the page even at the smallest size. */
  beyond: RowId[];
}

export interface BiodataPageProps {
  doc: BiodataDocument;
  template: BiodataTemplate;
  photoUrl: string | null;
  today?: Date;
  onFit?: (report: FitReport) => void;
  onPhotoError?: () => void;
}

export function BiodataPage({ doc, template, photoUrl, today, onFit, onPhotoError }: BiodataPageProps) {
  const content = buildContent(doc, today);
  const lang = doc.outputLanguage;
  const area = contentRect(template);
  const box = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  // Web fonts arriving later change line heights: fit again when they do.
  const [fontTick, setFontTick] = useState(0);

  useLayoutEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    const again = () => setFontTick((n) => n + 1);
    let alive = true;
    void fonts.ready.then(() => alive && again());
    fonts.addEventListener?.('loadingdone', again);
    return () => {
      alive = false;
      fonts.removeEventListener?.('loadingdone', again);
    };
  }, [lang]);

  useLayoutEffect(() => {
    const area = box.current;
    const text = flow.current;
    if (!area || !text) return;
    const available = area.clientHeight;
    const choice = chooseFit((step) => {
      text.style.setProperty('--bio-fit', String(step));
      return text.offsetHeight;
    }, available);
    text.style.setProperty('--bio-fit', String(choice.step));
    let beyond: RowId[] = [];
    if (choice.overflow) {
      const entries = [...text.querySelectorAll<HTMLElement>('[data-entry]')].map((el) => ({
        id: el.dataset.entry as RowId,
        bottom: bottomWithin(el, text),
      }));
      beyond = entriesBeyond(entries, available);
    }
    area.dataset.fit = String(choice.step);
    area.dataset.overflow = String(choice.overflow);
    onFit?.({ ...choice, beyond });
  });
  void fontTick;

  const p = template.palette;
  const slot = template.photo;
  const style = {
    '--bio-page': p.page,
    '--bio-title': p.title,
    '--bio-heading': p.heading,
    '--bio-label': p.label,
    '--bio-value': p.value,
    '--bio-rule': p.rule,
    '--bio-photo-border': p.photoBorder,
    '--bio-photo-fill': p.photoFill,
    '--bio-title-size': `${template.title.sizePt}pt`,
    '--bio-title-gap': `${template.title.spaceAfterMm}mm`,
    '--bio-section-gap': `${template.sectionGapMm}mm`,
    '--bio-label-width': `${template.labelWidthMm}mm`,
    width: `${PAGE.widthMm}mm`,
    height: `${PAGE.heightMm}mm`,
  };

  const [personal, others] = [content.sections.find((s) => s.id === 'personal'), content.sections.filter((s) => s.id !== 'personal')];

  return (
    <div class={`bio bio--${template.id} bio--${template.tone} bio--${lang}`} lang={htmlLang[lang]} style={style} data-biodata-page data-template={template.id}>
      <img class="bio__bg" src={template.art.screen} data-print-src={template.art.print} alt="" width={2480} height={3508} decoding="sync" />
      <div ref={box} class="bio__content" data-bio-content style={{ left: `${area.x}mm`, top: `${area.y}mm`, width: `${area.width}mm`, height: `${area.height}mm` }}>
        <div ref={flow} class="bio__flow">
          <div class="bio__title">{content.title}</div>
          {(personal || photoUrl) && (
            <div class="bio__intro">
              <div class="bio__intro-text">{personal && <Section section={personal} />}</div>
              {photoUrl && (
                <div
                  class="bio__photo-frame"
                  data-bio-photo
                  style={{ width: `${slot.widthMm}mm`, height: `${slot.heightMm}mm`, marginTop: `${slot.offsetTopMm}mm`, borderWidth: `${slot.borderMm}mm`, borderRadius: `${slot.radiusMm}mm` }}
                >
                  <img class="bio__photo" src={photoUrl} alt={content.photoLabel} decoding="sync" onError={onPhotoError} />
                </div>
              )}
            </div>
          )}
          {others.map((s) => (
            <Section key={s.id} section={s} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Bottom edge of `el` measured from the top of `root`, in layout pixels (unaffected by scaling). */
function bottomWithin(el: HTMLElement, root: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top + el.offsetHeight;
}

function Section({ section }: { section: BiodataSection }) {
  return (
    <div class="bio__section" data-section={section.id}>
      <div class="bio__heading">{section.heading}</div>
      <div class="bio__rule" />
      <dl class="bio__rows">
        {section.rows.map((r) => (
          <div class="bio__row" key={r.id} data-row={r.id} data-entry={r.id}>
            <dt class="bio__label">{r.label}</dt>
            <dd class="bio__value">
              <span class="bio__colon" aria-hidden="true">
                :
              </span>
              <span class="bio__text">{r.value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
