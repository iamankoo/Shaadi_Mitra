/**
 * Homepage (Phase 3), rebuilt from the approved mockups with real elements: hero with arched
 * photo frame, 4-feature strip, the four real templates (D6, D19) with selection, a short help
 * section, the "Create Your Biodata Now" call to action, and a resume prompt for saved drafts.
 * Templates / Features / Help in the navigation scroll to sections of this page.
 */
import { useSignal } from '@preact/signals';
import { Icon, RingDivider, type IconName } from '../../app/Icon';
import { navigate } from '../../app/router';
import { format } from '../../i18n';
import { TEMPLATE_IDS, type TemplateId } from '../../state/schema';
import { biodata, hasDraft, setTemplate, startOver, strings } from '../../state/store';
import './home.css';

export function HomeScreen() {
  return (
    <main class="home" data-screen="home" tabIndex={-1}>
      <ResumePrompt />
      <Hero />
      <FeatureStrip />
      <TemplateGallery />
      <BottomCta />
      <HelpSection />
    </main>
  );
}

function ResumePrompt() {
  const t = strings.value;
  const confirming = useSignal(false);
  const cleared = useSignal(false);
  if (cleared.value) {
    return (
      <p class="resume resume--done" role="status">
        {t.resume.cleared}
      </p>
    );
  }
  if (!hasDraft.value) return null;
  return (
    <section class="resume" aria-labelledby="resume-title">
      <div class="resume__text">
        <h2 id="resume-title">{confirming.value ? t.common.startOver : t.resume.title}</h2>
        <p>{confirming.value ? t.common.confirmStartOver : t.resume.body}</p>
      </div>
      <div class="resume__actions">
        {confirming.value ? (
          <>
            <button type="button" class="btn btn--danger" onClick={async () => { await startOver(); cleared.value = true; }}>
              {t.common.startOver}
            </button>
            <button type="button" class="btn btn--ghost" onClick={() => (confirming.value = false)}>
              {t.common.cancel}
            </button>
          </>
        ) : (
          <>
            <button type="button" class="btn btn--primary" onClick={() => navigate('editor')}>
              {t.resume.continue}
              <Icon name="arrowRight" size={20} />
            </button>
            <button type="button" class="btn btn--ghost" onClick={() => (confirming.value = true)}>
              {t.resume.startNew}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Hero() {
  const t = strings.value;
  const h = t.home;
  return (
    <section class="hero" aria-labelledby="hero-title">
      <img fetchpriority="low" class="hero__mandala hero__mandala--left" srcset="/images/ornaments/mandala-bottom-left-240.webp 240w, /images/ornaments/mandala-bottom-left.webp 330w" sizes="(min-width: 1019px) 14rem, (min-width: 510px) 22vw, 7rem" src="/images/ornaments/mandala-bottom-left.webp" alt="" width="330" height="368" aria-hidden="true" />
      <img fetchpriority="low" class="hero__mandala hero__mandala--right" srcset="/images/ornaments/mandala-top-right-240.webp 240w, /images/ornaments/mandala-top-right.webp 365w" sizes="(min-width: 1019px) 14rem, (min-width: 510px) 22vw, 7rem" src="/images/ornaments/mandala-top-right.webp" alt="" width="365" height="309" aria-hidden="true" />
      <div class="hero__inner">
        <div class="hero__copy">
          <h1 id="hero-title" class="hero__title">
            {h.heroEyebrow && <span class="hero__eyebrow">{h.heroEyebrow}</span>}
            {h.heroBefore && <span class="hero__line">{h.heroBefore}</span>}
            <span class="hero__highlight">{h.heroHighlight}</span>
            {h.heroAfter && <span class="hero__line">{h.heroAfter}</span>}
          </h1>
          <RingDivider />
          <p class="hero__body">{h.heroBody}</p>
        </div>
        <div class="hero__actions">
          <button type="button" class="btn btn--gold" onClick={() => navigate('editor')}>
            <Icon name="document" size={22} />
            <span>{h.ctaCreate}</span>
            <Icon name="arrowRight" size={22} />
          </button>
          <button type="button" class="btn btn--outline-gold" onClick={() => navigate('templates')}>
            <Icon name="grid" size={22} />
            <span>{h.ctaExplore}</span>
          </button>
        </div>
        <div class="hero__photo-wrap">
          <svg class="hero__arch-defs" width="0" height="0" aria-hidden="true" focusable="false">
            <defs>
              <clipPath id="hero-arch" clipPathUnits="objectBoundingBox">
                <path d={ARCH} />
              </clipPath>
            </defs>
          </svg>
          <div class="hero__photo-clip">
            <img class="hero__photo" src="/images/home/hero-couple.webp" alt={h.heroPhotoAlt} width="427" height="420" fetchpriority="high" />
          </div>
          <svg class="hero__arch-frame" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d={ARCH} fill="none" stroke="#e8bf7a" stroke-width="3" vector-effect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
    </section>
  );
}

/** Pointed (Mughal-style) arch in object-bounding-box units, used to clip and frame the photo. */
const ARCH =
  'M0.012 1V0.33C0.012 0.21 0.13 0.175 0.23 0.145C0.36 0.105 0.45 0.06 0.5 0.008C0.55 0.06 0.64 0.105 0.77 0.145C0.87 0.175 0.988 0.21 0.988 0.33V1Z';

const FEATURES: { icon: IconName; title: 'featureFastTitle' | 'featureCustomTitle' | 'featureTemplatesTitle' | 'featurePdfTitle'; body: 'featureFastBody' | 'featureCustomBody' | 'featureTemplatesBody' | 'featurePdfBody' }[] = [
  { icon: 'bolt', title: 'featureFastTitle', body: 'featureFastBody' },
  { icon: 'edit', title: 'featureCustomTitle', body: 'featureCustomBody' },
  { icon: 'palette', title: 'featureTemplatesTitle', body: 'featureTemplatesBody' },
  { icon: 'download', title: 'featurePdfTitle', body: 'featurePdfBody' },
];

function FeatureStrip() {
  const h = strings.value.home;
  return (
    <section id="features" class="features" aria-labelledby="features-title">
      <h2 id="features-title" class="visually-hidden">{strings.value.nav.features}</h2>
      <ul class="features__list">
        {FEATURES.map((f) => (
          <li key={f.title} class="features__item">
            <span class="features__icon">
              <Icon name={f.icon} size={24} />
            </span>
            <span class="features__text">
              <strong>{h[f.title]}</strong>
              <span>{h[f.body]}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const BADGE_ICONS: Record<TemplateId, IconName> = {
  'template-1': 'crown',
  'template-2': 'flower',
  'template-3': 'leaf',
  'template-4': 'diamond',
};

function TemplateGallery() {
  const t = strings.value;
  const selected = biodata.value.templateId;
  return (
    <section id="templates" class="gallery" aria-labelledby="templates-title">
      <SectionHeading id="templates-title" title={t.home.popularTitle} subtitle={t.home.popularSubtitle} />
      {/* The mockups show no instructions here; they stay for screen-reader users. */}
      <p class="visually-hidden">{t.home.galleryHint}</p>
      <ul class="gallery__grid">
        {TEMPLATE_IDS.map((id) => {
          const tpl = t.templates[id];
          const isSelected = id === selected;
          return (
            <li key={id}>
              <button
                type="button"
                class={`template-card${isSelected ? ' is-selected' : ''}`}
                aria-pressed={isSelected}
                data-template={id}
                onClick={() => setTemplate(id)}
              >
                <span class="template-card__frame">
                  <img fetchpriority="low" src={`/images/templates/${id}-thumb.webp`} alt="" width="480" height="671" loading="lazy" decoding="async" />
                  {isSelected && (
                    <span class="template-card__check" aria-hidden="true">
                      <Icon name="check" size={18} />
                    </span>
                  )}
                </span>
                <span class="template-card__name">{tpl.name}</span>
                <span class="template-card__badge">
                  <Icon name={BADGE_ICONS[id]} size={16} />
                  {tpl.badge}
                </span>
                {/* The gold border and tick show the selection; the words are for screen readers. */}
                <span class="visually-hidden">{isSelected ? t.home.selected : t.home.select}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p class="gallery__selected visually-hidden" aria-live="polite">
        {format(t.home.selectedTemplate, { name: t.templates[selected].name })}
      </p>
    </section>
  );
}

function SectionHeading({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div class="section-heading">
      <div class="section-heading__row">
        <span class="section-heading__flourish" aria-hidden="true" />
        <h2 id={id}>{title}</h2>
        <span class="section-heading__flourish section-heading__flourish--end" aria-hidden="true" />
      </div>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

const FAQ_KEYS = ['account', 'privacy', 'pdf', 'hindi', 'cost'] as const;

function HelpSection() {
  const t = strings.value;
  return (
    <section id="help" class="help" aria-labelledby="help-title">
      <SectionHeading id="help-title" title={t.help.title} subtitle={t.help.subtitle} />
      <div class="help__list">
        {FAQ_KEYS.map((k) => (
          <details key={k} class="help__item">
            <summary>
              <span>{t.help.items[k].q}</span>
              <Icon name="chevronDown" size={20} class="help__chevron" />
            </summary>
            <p>{t.help.items[k].a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function BottomCta() {
  const t = strings.value;
  return (
    <section class="bottom-cta" aria-label={t.home.ctaBottom}>
      <img class="bottom-cta__leaf bottom-cta__leaf--left" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" aria-hidden="true" loading="lazy" />
      <button type="button" class="btn btn--maroon btn--large" onClick={() => navigate('editor')}>
        <Icon name="document" size={24} />
        <span>{t.home.ctaBottom}</span>
        <Icon name="arrowRight" size={24} />
      </button>
      <img class="bottom-cta__leaf bottom-cta__leaf--right" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" aria-hidden="true" loading="lazy" />
      <p class="bottom-cta__privacy">{t.home.privacyNote}</p>
    </section>
  );
}
