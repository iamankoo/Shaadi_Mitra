import { strings, uiLanguage } from '../state/store';
import { LanguageSwitch } from './LanguageSwitch';
import { RouteLink, TopNav } from './nav';

/**
 * App header: brand on the left, main navigation in the middle (from 1024 px; below that the
 * bottom tab bar takes over), and the Hindi/English switch on the right — in the slot the mockups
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
      <RouteLink to="home" class="brand" label={t.app.homeLink}>
        <img class="brand__mark" src="/images/brand/logo-mark.webp" alt="" width="282" height="236" />
        <img class="brand__wordmark" src={wordmark.src} alt={t.app.name} width={wordmark.width} height={wordmark.height} />
      </RouteLink>
      <TopNav />
      <LanguageSwitch />
    </header>
  );
}
