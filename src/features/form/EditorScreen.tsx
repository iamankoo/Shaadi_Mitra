/**
 * Create Biodata entry (Phase 3). Confirms the chosen template and the biodata's language from
 * the one BiodataDocument in the store (no second model) and lets the user change either.
 * The details form (Phase 4) and the live preview (Phase 5) are built here later; until then
 * this screen says so plainly instead of showing a fake form.
 */
import { Icon } from '../../app/Icon';
import { RouteLink } from '../../app/nav';
import { htmlLang } from '../../i18n';
import { LANGS, type Lang } from '../../state/schema';
import { biodata, setOutputLanguage, strings } from '../../state/store';
import './editor.css';

export function EditorScreen() {
  const t = strings.value;
  const doc = biodata.value;
  const tpl = t.templates[doc.templateId];

  const names: Record<Lang, string> = { en: t.language.english, hi: t.language.hindi };

  return (
    <main class="screen editor-entry" data-screen="editor" tabIndex={-1}>
      <h1>{t.editor.title}</h1>
      <p class="editor-entry__lead">{t.editor.lead}</p>

      <div class="editor-entry__grid">
        <section class="editor-entry__card" aria-labelledby="entry-template">
          <h2 id="entry-template">{t.editor.templateHeading}</h2>
          <div class="editor-entry__template">
            <img src={`/images/templates/${doc.templateId}-thumb.webp`} alt="" width="480" height="671" />
            <div>
              <p class="editor-entry__template-name" data-testid="entry-template-name">{tpl.name}</p>
              <p class="editor-entry__muted">{tpl.badge}</p>
              <RouteLink to="templates" class="btn btn--ghost">
                <Icon name="grid" size={20} />
                <span>{t.editor.changeTemplate}</span>
              </RouteLink>
            </div>
          </div>
        </section>

        <section class="editor-entry__card" aria-labelledby="entry-language">
          <h2 id="entry-language">{t.editor.languageHeading}</h2>
          <p class="editor-entry__muted">{t.editor.languageHelp}</p>
          <div class="editor-entry__langs" role="group" aria-labelledby="entry-language">
            {LANGS.map((lang) => (
              <button
                key={lang}
                type="button"
                lang={htmlLang[lang]}
                class="editor-entry__lang"
                aria-pressed={doc.outputLanguage === lang}
                onClick={() => setOutputLanguage(lang)}
              >
                {names[lang]}
              </button>
            ))}
          </div>
        </section>
      </div>

      <section class="editor-entry__next" aria-labelledby="entry-next">
        <h2 id="entry-next">
          <Icon name="edit" size={22} />
          <span>{t.editor.nextHeading}</span>
        </h2>
        <p>{t.editor.nextBody}</p>
        <p class="editor-entry__saved">
          <Icon name="lock" size={18} />
          <span>{t.editor.savedNote}</span>
        </p>
      </section>
    </main>
  );
}
