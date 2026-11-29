import { strings, uiLanguage } from '../state/store';
import { LanguageSwitch } from './LanguageSwitch';
import { hrefFor } from './router';

/**
 * App header: brand on the left, Hindi/English switch on the right — in the slot the mockups
 * used for "Login / Sign Up" (owner decisions D1, D2). No login, account icon or theme toggle.
 */
const WORDMARKS = {
  en: { src: '/images/brand/wordmark-en.webp', width: 700, height: 141 },
  hi: { src: '/images/brand/wordmark-hi.webp', width: 587, height: 150 },
} as const;

export function Header() {
  const t = strings.value;
  const wordmark = WORDMARKS[uiLanguage.value];
  return (
    <header class="app-header">
      <a class="brand" href={hrefFor('home')} aria-label={t.app.homeLink}>
        <img class="brand__mark" src="/images/brand/logo-mark.webp" alt="" width="282" height="236" />
        <img class="brand__wordmark" src={wordmark.src} alt={t.app.name} width={wordmark.width} height={wordmark.height} />
      </a>
      <LanguageSwitch />
    </header>
  );
}
