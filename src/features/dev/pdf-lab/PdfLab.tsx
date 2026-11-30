/**
 * Phase 2 PDF lab (route #/dev/pdf-lab; dev server and `npm run build:lab` only — never in the
 * production build). One hard-coded biodata in English and Hindi on templates 1 and 3, both
 * export methods, timings and sizes. Used by tests/e2e/pdf.spec.ts and for manual device runs.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { format } from '../../../i18n';
import { strings } from '../../../state/store';
import type { Lang } from '../../../state/schema';
import { pdfFileName } from '../../../utils/filename';
import { saveBlob } from '../../pdf/download';
import { createImagePdf } from '../../pdf/imagePdf';
import { preloadPrintImages, preparePrint, printBiodata } from '../../pdf/print';
import { A4_200DPI_WIDTH, A4_300DPI_WIDTH } from '../../pdf/rasterize';
import { withExportStage } from '../../pdf/stage';
import { SAMPLE_PHOTO_PRINT_URL, SAMPLE_PHOTO_URL, SAMPLE_TODAY, sampleBiodata } from './sample';
import { SpikePage, type SpikeTemplate } from './SpikePage';
import './pdf-lab.css';

interface RunResult {
  id: number;
  method: 'download';
  lang: Lang;
  template: SpikeTemplate;
  widthPx: number;
  heightPx: number;
  ms: number;
  rasterMs: number;
  encodeMs: number;
  bytes: number;
  filename: string;
  error?: string;
}

declare global {
  interface Window {
    /** Test hook (lab only): puts the current page in the print host without opening a dialog. */
    __pdfLab?: { preparePrint: () => Promise<() => void> };
  }
}

/**
 * Optional query for automated runs in browsers without a print API for tests (stock Firefox):
 * `?lang=en&template=template-3&autoprint=1` opens in that state and presses Print once ready.
 */
const query = new URLSearchParams(location.search);
const initialLang: Lang = query.get('lang') === 'en' ? 'en' : 'hi';
const initialTemplate: SpikeTemplate = query.get('template') === 'template-3' ? 'template-3' : 'template-1';

export function PdfLab() {
  const t = strings.value.export;
  const [lang, setLang] = useState<Lang>(initialLang);
  const [template, setTemplate] = useState<SpikeTemplate>(initialTemplate);
  const [dpi, setDpi] = useState<300 | 200>(300);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<RunResult[]>([]);
  const doc = sampleBiodata(lang);
  const [name, setName] = useState(doc.personal.name);
  useEffect(() => setName(sampleBiodata(lang).personal.name), [lang]);
  doc.personal.name = name;

  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    // Deferred a frame so the resulting layout change never re-enters the observer callback.
    const ro = new ResizeObserver(() =>
      requestAnimationFrame(() => setScale(Math.min(1, el.clientWidth / ((210 / 25.4) * 96)))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pageEl = () => previewRef.current?.querySelector<HTMLElement>('[data-biodata-page]') ?? null;

  useEffect(() => {
    window.__pdfLab = {
      preparePrint: () => {
        const el = pageEl();
        if (!el) throw new Error('no page');
        return preparePrint(el, name);
      },
    };
    return () => delete window.__pdfLab;
  }, [name]);

  useEffect(() => {
    const el = pageEl();
    if (el) preloadPrintImages(el);
  }, [template]);

  useEffect(() => {
    if (query.get('autoprint') !== '1') return;
    void (async () => {
      await document.fonts.ready;
      const el = pageEl();
      if (!el) return;
      await Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)));
      void print();
    })();
  }, []);

  const makePage = () => <SpikePage doc={doc} template={template} photoUrl={SAMPLE_PHOTO_URL} photoPrintUrl={SAMPLE_PHOTO_PRINT_URL} today={SAMPLE_TODAY} />;

  async function download() {
    setBusy(true);
    const base = { id: Date.now(), method: 'download' as const, lang, template };
    try {
      const r = await withExportStage(makePage(), (el) =>
        createImagePdf({ page: el, name, lang: lang === 'hi' ? 'hi-IN' : 'en-IN', widthPx: dpi === 300 ? A4_300DPI_WIDTH : A4_200DPI_WIDTH }),
      );
      saveBlob(r.blob, r.filename);
      setResults((rs) => [
        { ...base, widthPx: r.widthPx, heightPx: r.heightPx, ms: r.timings.total, rasterMs: r.timings.rasterize, encodeMs: r.timings.encode, bytes: r.blob.size, filename: r.filename },
        ...rs,
      ]);
    } catch (e) {
      setResults((rs) => [
        { ...base, widthPx: 0, heightPx: 0, ms: 0, rasterMs: 0, encodeMs: 0, bytes: 0, filename: pdfFileName(name), error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) },
        ...rs,
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function print() {
    const el = pageEl();
    if (el) await printBiodata(el, name);
  }

  return (
    <main class="screen pdf-lab" data-screen="dev-pdf-lab">
      <h1 lang="en">PDF lab (Phase 2)</h1>
      <div class="pdf-lab__layout">
        <div class="pdf-lab__panel">
          <fieldset lang="en">
            <legend>Biodata language</legend>
            <Toggle value={lang} options={[['en', 'English'], ['hi', 'हिन्दी']]} onChange={setLang} name="lang" />
          </fieldset>
          <fieldset lang="en">
            <legend>Template</legend>
            <Toggle value={template} options={[['template-1', 'Shubh Aarambh'], ['template-3', 'Royal Dark Plain']]} onChange={setTemplate} name="template" />
          </fieldset>
          <fieldset lang="en">
            <legend>Resolution</legend>
            <Toggle value={String(dpi)} options={[['300', '300 DPI'], ['200', '200 DPI']]} onChange={(v) => setDpi(v === '200' ? 200 : 300)} name="dpi" />
          </fieldset>
          <label class="pdf-lab__name" lang="en">
            Name (filename)
            <input value={name} onInput={(e) => setName(e.currentTarget.value)} data-testid="lab-name" />
          </label>

          <div class="pdf-actions">
            <button type="button" class="pdf-actions__primary" onClick={download} disabled={busy} data-testid="download-pdf">
              {busy ? t.generating : t.download}
            </button>
            <p class="pdf-actions__hint">{format(t.downloadHint, { filename: pdfFileName(name) })}</p>
            <button type="button" class="pdf-actions__secondary" onClick={() => void print()} data-testid="print-pdf">
              {t.print}
            </button>
            <p class="pdf-actions__hint">{t.printHint}</p>
          </div>

          <ol class="pdf-lab__results" lang="en" aria-live="polite">
            {results.map((r) => (
              <li key={r.id} data-testid="lab-result" data-ok={r.error ? 'false' : 'true'} data-ms={Math.round(r.ms)} data-bytes={r.bytes}>
                {r.error
                  ? `${r.lang} · ${r.template}: FAILED — ${r.error}`
                  : `canvas2d · ${r.lang} · ${r.template} · ${r.widthPx}×${r.heightPx} · ${Math.round(r.ms)} ms (raster ${Math.round(r.rasterMs)}, jpeg ${Math.round(r.encodeMs)}) · ${(r.bytes / 1024).toFixed(0)} KB · ${r.filename}`}
              </li>
            ))}
          </ol>
        </div>

        <div class="pdf-lab__preview" ref={previewRef}>
          <div class="pdf-lab__sizer" style={{ height: `${297 * (96 / 25.4) * scale}px` }}>
            <div class="pdf-lab__scaler" style={{ transform: `scale(${scale})` }}>
              {makePage()}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function Toggle<T extends string>({ value, options, onChange, name }: { value: T; options: [T, string][]; onChange: (v: T) => void; name: string }) {
  return (
    <div class="pdf-lab__toggle" role="group">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} data-testid={`${name}-${v}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
