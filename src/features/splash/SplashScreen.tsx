import { useState } from 'preact/hooks';
import { Icon, RingDivider } from '../../app/Icon';
import { navigate, route } from '../../app/router';
import { getDictionary, htmlLang } from '../../i18n';
import type { Lang } from '../../state/schema';
import { languageChosen, setUiLanguage, uiLanguage } from '../../state/store';
import './splash.css';

const WORDMARKS = {
  en: { src: '/images/brand/wordmark-en.webp', width: 700, height: 141 },
  hi: { src: '/images/brand/wordmark-hi.webp', width: 587, height: 164 },
} as const;

/** Language the splash is shown in before a choice: saved choice, else the browser's language. */
function initialPreview(): Lang {
  if (languageChosen.value) return uiLanguage.value;
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  return langs.some((l) => l?.toLowerCase().startsWith('hi')) ? 'hi' : 'en';
}

/**
 * A corner ribbon as in the mockups: a shaded satin fold edged by a broad gold band and a fine
 * highlight. The bottom-right one is the same drawing turned half a circle.
 */
function Ribbon({ corner }: { corner: 'tl' | 'br' }) {
  return (
    <svg class={`splash__swoosh splash__swoosh--${corner}`} viewBox="0 0 440 260" preserveAspectRatio="none" focusable="false">
      <path d="M0 0H372C300 14 262 62 198 98C130 136 56 130 0 222Z" fill="url(#splash-satin)" />
      <path d="M398 0C320 14 276 66 208 104C138 142 58 136 0 236L0 208C46 128 118 122 186 88C254 52 288 12 356 0Z" fill="url(#splash-gold)" />
      <path d="M380 0C310 16 270 62 202 98C134 134 54 130 0 224" fill="none" stroke="#fff3d6" stroke-width="2" opacity="0.75" />
      <path d="M438 0C340 18 296 80 224 120C150 162 66 160 0 258" fill="none" stroke="url(#splash-gold)" stroke-width="3" opacity="0.85" />
    </svg>
  );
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
        <img fetchpriority="low" class="splash__mandala splash__mandala--tr" src="/images/ornaments/mandala-top-right.webp" alt="" width="365" height="309" />
        <img fetchpriority="low" class="splash__mandala splash__mandala--bl" src="/images/ornaments/mandala-bottom-left.webp" alt="" width="330" height="368" />
        <img fetchpriority="low" class="splash__leaf splash__leaf--tl" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" />
        <img fetchpriority="low" class="splash__leaf splash__leaf--br" src="/images/ornaments/leaf-sprig.webp" alt="" width="252" height="216" />
        <Ribbon corner="tl" />
        <Ribbon corner="br" />
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient id="splash-gold" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stop-color="#8a561c" />
              <stop offset="0.2" stop-color="#e2ab57" />
              <stop offset="0.45" stop-color="#fdeecb" />
              <stop offset="0.65" stop-color="#d6933c" />
              <stop offset="0.85" stop-color="#f8dfae" />
              <stop offset="1" stop-color="#a86d27" />
            </linearGradient>
            <linearGradient id="splash-satin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#7a1016" />
              <stop offset="0.35" stop-color="#b8523c" />
              <stop offset="0.6" stop-color="#8f1c20" />
              <stop offset="1" stop-color="#4f0212" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div class="splash__content">
        <img class="splash__logo" src="/images/brand/logo-mark.webp" alt="" width="282" height="236" />
        <h1 class="splash__title">
          <img class="splash__wordmark" fetchpriority="high" src={wordmark.src} alt={t.app.name} width={wordmark.width} height={wordmark.height} />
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
