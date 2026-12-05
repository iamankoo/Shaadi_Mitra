/**
 * Create Biodata: the builder. Design and biodata language on top; below them the two-step
 * details form (Phase 4) and the live A4 preview (Phase 5) — side by side from 1024 px, as
 * Form / Preview tabs below. Step 1 is `#/create`, step 2 is `#/create/family`, so a reload — or
 * the browser's Back button — returns to the right step. All values live in the one
 * BiodataDocument in the store; the form and the preview both read it directly.
 *
 * PDF download is not built yet (Phase 8) and the screen says so.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../../app/Icon';
import { RouteLink } from '../../app/nav';
import { navigate, route } from '../../app/router';
import { htmlLang } from '../../i18n';
import { validatePersonal } from '../../state/formValidation';
import { LANGS, type Lang } from '../../state/schema';
import { biodata, saveState, setOutputLanguage, startOver, strings, uiLanguage, type SaveState } from '../../state/store';
import { BuilderTabs } from '../preview/BuilderTabs';
import { PreviewPane } from '../preview/PreviewPane';
import { TemplatePicker } from '../preview/TemplatePicker';
import { builderTab, fitReport } from '../preview/state';
import { DESKTOP_QUERY, useMediaQuery } from '../preview/useMediaQuery';
import { getTemplate } from '../../templates/registry';
import { ConfirmDialog } from './ConfirmDialog';
import { FamilyStep } from './FamilyStep';
import { PersonalStep } from './PersonalStep';
import { announce, liveMessage } from './useStepForm';
import './editor.css';

type Step = 1 | 2;

export function EditorScreen() {
  const t = strings.value;
  const doc = biodata.value;
  const step: Step = route.value === 'editor-family' ? 2 : 1;
  const personalValid = Object.keys(validatePersonal(doc.personal)).length === 0;

  // Step 2 is only reachable once step 1 is valid (e.g. a typed or stale #/create/family link).
  useEffect(() => {
    if (step === 2 && !personalValid) location.replace('#/create');
  }, [step, personalValid]);

  // Move focus to the step's heading when the step changes (not on first load) so keyboard and
  // screen-reader users land on the new step. Only when focus has nowhere deliberate to be (the
  // button that was pressed is gone, so it falls back to <body>): if the user has already tapped
  // into a field, taking focus away would silently swallow their first keystrokes.
  const lastStep = useRef<Step | null>(null);
  useEffect(() => {
    if (lastStep.current !== null && lastStep.current !== step) {
      const active = document.activeElement;
      if (!active || active === document.body || active === document.querySelector('main')) {
        document.getElementById('step-heading')?.focus({ preventScroll: true });
      }
    }
    lastStep.current = step;
  }, [step]);

  const [complete, setComplete] = useState(false);
  // The "details complete" panel belongs to the moment of finishing; leaving the step hides it.
  useEffect(() => setComplete(false), [step]);
  useEffect(() => {
    if (complete) document.getElementById('complete-title')?.focus();
  }, [complete]);
  const [confirming, setConfirming] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const startOverButton = useRef<HTMLButtonElement>(null);

  const ui = uiLanguage.value;
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const tab = builderTab.value;
  // In the split view an overflow list can make the preview column taller than the window.
  const scrollingPreview = desktop && fitReport.value.overflow;
  const names: Record<Lang, string> = { en: t.language.english, hi: t.language.hindi };

  const goFamily = () => navigate('editor-family');
  const goPersonal = () => {
    setComplete(false);
    navigate('editor');
  };

  const cancelStartOver = () => setConfirming(false);

  // When the dialog has closed, put focus back on the button that opened it. Done after the
  // browser's own close handling (WebKit restores focus to <body> there), hence the frame delay.
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (wasConfirming.current && !confirming) {
      const id = requestAnimationFrame(() => startOverButton.current?.focus());
      wasConfirming.current = confirming;
      return () => cancelAnimationFrame(id);
    }
    wasConfirming.current = confirming;
    return undefined;
  }, [confirming]);

  const confirmStartOver = async () => {
    setConfirming(false);
    await startOver();
    setComplete(false);
    setResetKey((k) => k + 1); // remount the steps: empty values, no stale errors
    builderTab.value = 'form';
    navigate('editor');
    announce(t.resume.cleared);
    startOverButton.current?.focus();
  };

  return (
    <main class="screen editor" data-screen="editor" data-step={step} tabIndex={-1}>
      <h1>{t.editor.title}</h1>
      <p class="editor__lead">{t.editor.lead}</p>

      <div class="editor__entry">
        <section class="editor__card" aria-labelledby="entry-template">
          <h2 id="entry-template">{t.editor.templateHeading}</h2>
          <TemplatePicker labelledBy="entry-template" />
          <div class="editor__template-line">
            <p class="editor__template-name" data-testid="entry-template-name">
              {getTemplate(doc.templateId).name[ui]}
            </p>
            <RouteLink to="templates" class="btn btn--ghost editor__see-all">
              <Icon name="grid" size={20} />
              <span>{t.editor.changeTemplate}</span>
            </RouteLink>
          </div>
        </section>

        <section class="editor__card" aria-labelledby="entry-language">
          <h2 id="entry-language">{t.editor.languageHeading}</h2>
          <p class="editor__muted">{t.editor.languageHelp}</p>
          <div class="editor__langs" role="group" aria-labelledby="entry-language">
            {LANGS.map((lang) => (
              <button key={lang} type="button" lang={htmlLang[lang]} class="editor__lang" aria-pressed={doc.outputLanguage === lang} onClick={() => setOutputLanguage(lang)}>
                {names[lang]}
              </button>
            ))}
          </div>
        </section>
      </div>

      {!desktop && <BuilderTabs />}

      <div class="builder">
        <div
          id="panel-form"
          class={`builder__form${!desktop && tab !== 'form' ? ' builder__panel--hidden' : ''}`}
          {...(desktop ? {} : { role: 'tabpanel', 'aria-labelledby': 'tab-form' })}
        >
      <Progress step={step} personalValid={personalValid} />

      <div class="editor__status">
        <SaveStatus />
        <button ref={startOverButton} type="button" class="btn btn--ghost editor__start-over" onClick={() => setConfirming(true)}>
          {t.common.startOver}
        </button>
      </div>

      <div class="editor__form" key={resetKey}>
        {step === 1 && <PersonalStep onContinue={goFamily} />}
        {step === 2 && personalValid && (
          <FamilyStep
            onBack={goPersonal}
            onFinish={() => {
              setComplete(true);
              announce(t.form.completeTitle);
            }}
          />
        )}
        {step === 2 && complete && (
          <section class="editor__complete" aria-labelledby="complete-title">
            <h2 id="complete-title" tabIndex={-1}>
              <Icon name="check" size={22} />
              <span>{t.form.completeTitle}</span>
            </h2>
            <p>{t.form.completeBody}</p>
            <div class="editor__complete-actions">
              {!desktop && (
                <button type="button" class="btn btn--primary" onClick={() => (builderTab.value = 'preview')}>
                  {t.preview.view}
                </button>
              )}
              <button type="button" class="btn btn--ghost" onClick={goPersonal}>
                {t.form.editPersonal}
              </button>
            </div>
          </section>
        )}
      </div>

        </div>

        <div
          id="panel-preview"
          class={`builder__preview${!desktop && tab !== 'preview' ? ' builder__panel--hidden' : ''}${scrollingPreview ? ' builder__preview--long' : ''}`}
          {...(desktop ? {} : { role: 'tabpanel', 'aria-labelledby': 'tab-preview' })}
          {...(scrollingPreview ? { role: 'region', 'aria-labelledby': 'preview-title', tabIndex: 0 } : {})}
        >
          <PreviewPane desktop={desktop} />
        </div>
      </div>

      {/* One polite live region for validation and status announcements. */}
      <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid="live-region">
        {liveMessage.value}
      </div>

      <ConfirmDialog
        open={confirming}
        title={t.common.startOver}
        message={t.common.confirmStartOver}
        confirmLabel={t.common.startOver}
        cancelLabel={t.common.cancel}
        onConfirm={() => void confirmStartOver()}
        onCancel={cancelStartOver}
      />
    </main>
  );
}

function Progress({ step, personalValid }: { step: Step; personalValid: boolean }) {
  const t = strings.value.form;
  const items = [
    { n: 1 as const, title: t.personalTitle },
    { n: 2 as const, title: t.familyTitle },
  ];
  return (
    <nav class="progress" aria-label={t.progressLabel}>
      <ol>
        {items.map(({ n, title }) => {
          const done = n < step && personalValid;
          const current = n === step;
          return (
            <li key={n} class={`progress__step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`} aria-current={current ? 'step' : undefined} data-step={n}>
              <span class="progress__marker" aria-hidden="true">
                {done ? <Icon name="check" size={18} /> : n}
              </span>
              <span class="progress__text">
                <span class="progress__count">{t.stepOf.replace('{n}', String(n)).replace('{total}', '2')}</span>
                <span class="progress__title">{title}</span>
                {(current || done) && <span class="visually-hidden">, {current ? t.stepCurrent : t.stepDone}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function SaveStatus() {
  const t = strings.value.form.saveState;
  const state: SaveState = saveState.value;
  // Not a live region itself (it would speak on every keystroke); only problems are announced.
  useEffect(() => {
    if (state === 'failed' || state === 'unavailable') announce(t[state]);
  }, [state]);
  return (
    <p class={`save-status save-status--${state}`} data-testid="save-status" data-state={state}>
      <span class="save-status__dot" aria-hidden="true" />
      <span>{t[state]}</span>
    </p>
  );
}
