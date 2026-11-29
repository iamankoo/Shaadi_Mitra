import { navigate } from '../../app/router';
import { setUiLanguage, strings } from '../../state/store';

/** Phase 1 placeholder. The designed splash screen is built in Phase 3. */
export function SplashScreen() {
  const t = strings.value;
  const choose = (lang: 'en' | 'hi') => {
    setUiLanguage(lang);
    navigate('home');
  };
  return (
    <main class="screen" data-screen="splash">
      <h1>{t.app.name}</h1>
      <p>{t.app.tagline}</p>
      <h2 id="choose-lang">{t.language.chooseTitle}</h2>
      <div role="group" aria-labelledby="choose-lang">
        <button type="button" lang="hi-IN" onClick={() => choose('hi')}>
          हिन्दी
        </button>{' '}
        <button type="button" lang="en-IN" onClick={() => choose('en')}>
          English
        </button>
      </div>
    </main>
  );
}
