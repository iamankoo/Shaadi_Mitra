import { strings } from '../../state/store';

/** Phase 1 placeholder. Form (Phase 4) and preview (Phase 5) are built here later. */
export function EditorScreen() {
  const t = strings.value;
  return (
    <main class="screen" data-screen="editor">
      <h1>{t.editor.title}</h1>
      <p>{t.editor.placeholder}</p>
    </main>
  );
}
