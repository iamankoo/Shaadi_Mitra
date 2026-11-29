import { LANGS, type Lang } from '../state/schema';
import { setUiLanguage, strings, uiLanguage } from '../state/store';

/** Hindi / English switch shown in the header on every screen (owner decision D2). */
export function LanguageSwitch() {
  const t = strings.value.language;
  const names: Record<Lang, string> = { en: t.english, hi: t.hindi };
  // Short labels keep the header within 320px phones; the accessible name is always the full one.
  const short: Record<Lang, string> = { en: 'EN', hi: 'हिं' };
  return (
    <div class="lang-switch" role="group" aria-label={t.switchLabel}>
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          class="lang-switch__option"
          lang={lang === 'hi' ? 'hi-IN' : 'en-IN'}
          aria-label={names[lang]}
          aria-pressed={uiLanguage.value === lang}
          onClick={() => setUiLanguage(lang)}
        >
          <span class="lang-switch__long" aria-hidden="true">{names[lang]}</span>
          <span class="lang-switch__short" aria-hidden="true">{short[lang]}</span>
        </button>
      ))}
    </div>
  );
}
