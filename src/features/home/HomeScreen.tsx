import { hrefFor } from '../../app/router';
import { strings } from '../../state/store';

/** Phase 1 placeholder. The designed homepage is built in Phase 3. */
export function HomeScreen() {
  const t = strings.value;
  return (
    <main class="screen" data-screen="home">
      <h1>{t.app.name}</h1>
      <p>{t.home.privacyNote}</p>
      <a href={hrefFor('editor')}>{t.nav.createBiodata}</a>
    </main>
  );
}
