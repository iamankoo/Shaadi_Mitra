import { useState } from 'preact/hooks';
import { Icon, RingDivider } from '../../app/Icon';
import { navigate, route } from '../../app/router';
import { getDictionary, htmlLang } from '../../i18n';
import type { Lang } from '../../state/schema';
import { languageChosen, setUiLanguage, uiLanguage } from '../../state/store';
import './splash.css';

const WORDMARKS = {
  en: { src: '/images/brand/wordmark-en.webp', width: 700, height: 141 },
  hi: { src: '/images/brand/wordmark-hi.webp', width: 587, height: 150 },
} as const;

/** Language the splash is shown in before a choice: saved choice, else the browser's language. */
function initialPreview(): Lang {
  if (languageChosen.value) return uiLanguage.value;
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  return langs.some((l) => l?.toLowerCase().startsWith('hi')) ? 'hi' : 'en';
}

/**
 * Splash and language choice (locked requirement 1, D2). Shown on the first visit, or when
 * `#/welcome` is opened; a saved choice skips it on later visits. Choosing a language saves it
 * on this device and continues to the page that was requested (the homepage by default).
 */
export function SplashScreen() {
  const [preview] = useState<Lang>(initialPreview);
  const t = getDictionary(preview);
  const wordmark = WORDMARKS[preview];

  const choose = (lang: Lang) => {
    setUiLanguage(lang);
    if (route.value === 'splash') navigate('home');
  };

  return (
    <main class="splash" data-screen="splash" lang={htmlLang[preview]} tabIndex={-1}>
      <div class="splash__decor" aria-hidden="true">
        <img class="splash__mandala splash__mandala--tr" src="/images/ornaments/mandala-top-right.webp" alt="" width="365" height="309" />
        <img class="splash__mandala splash__mandala--bl" src="/images/ornaments/mandala-bottom-left.webp" alt="" width="330" height="368" />
        <img class="splash__leaf splash__leaf--tl" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" />
        <img class="splash__leaf splash__leaf--br" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" />
        <svg class="splash__swoosh splash__swoosh--tl" viewBox="0 0 400 300" preserveAspectRatio="none">
          <path d="M0 300C40 170 120 70 400 0H0z" fill="rgb(140 30 25 / 0.55)" />
          <path d="M0 300C40 170 120 70 400 0" fill="none" stroke="url(#splash-gold)" stroke-width="5" />
        </svg>
        <svg class="splash__swoosh splash__swoosh--br" viewBox="0 0 400 300" preserveAspectRatio="none">
          <path d="M400 0C360 130 280 230 0 300H400z" fill="rgb(140 30 25 / 0.55)" />
          <path d="M400 0C360 130 280 230 0 300" fill="none" stroke="url(#splash-gold)" stroke-width="5" />
        </svg>
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient id="splash-gold" x1="0" x2="1">
              <stop offset="0" stop-color="#f3d4a8" />
              <stop offset="0.5" stop-color="#d6933c" />
              <stop offset="1" stop-color="#f3d4a8" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div class="splash__content">
        <img class="splash__logo" src="/images/brand/logo-mark.webp" alt="" width="282" height="236" />
        <h1 class="splash__title">
          <img class="splash__wordmark" src={wordmark.src} alt={t.app.name} width={wordmark.width} height={wordmark.height} />
        </h1>
        <p class="splash__tagline">{t.app.tagline}</p>
        <RingDivider />
        <p class="splash__subtitle">{t.splash.subtitle}</p>

        <h2 class="splash__choose" id="choose-lang">
          {t.splash.getStarted}
          <span aria-hidden="true"> · </span>
          <span class="splash__choose-sub">{t.language.chooseTitle}</span>
        </h2>
        <div class="splash__choices" role="group" aria-labelledby="choose-lang">
          {(['hi', 'en'] as const).map((lang) => (
            <button key={lang} type="button" class={`splash__choice${lang === preview ? ' is-suggested' : ''}`} lang={htmlLang[lang]} onClick={() => choose(lang)}>
              <span>{lang === 'hi' ? 'हिन्दी' : 'English'}</span>
              <Icon name="arrowRight" size={22} />
            </button>
          ))}
        </div>
        <p class="splash__note">{t.splash.changeLater}</p>
      </div>
    </main>
  );
}
