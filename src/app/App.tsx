import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { EditorScreen } from '../features/form/EditorScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { SplashScreen } from '../features/splash/SplashScreen';
import { htmlLang } from '../i18n';
import { languageChosen, strings, uiLanguage } from '../state/store';
import { Header } from './Header';
import { route } from './router';
import { StorageNotice } from './StorageNotice';

/** Loaded only in development; the import is removed from production builds. */
function DevSpecimen() {
  const [Comp, setComp] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (import.meta.env.DEV) {
      void import('../features/dev/TypeSpecimen').then((m) => setComp(() => m.TypeSpecimen));
    }
  }, []);
  return Comp ? <Comp /> : null;
}

/** Phase 2 PDF lab: dev server and `npm run build:lab` only (`__PDF_LAB__` is false otherwise). */
function DevPdfLab() {
  const [Comp, setComp] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (__PDF_LAB__) {
      void import('../features/dev/pdf-lab/PdfLab').then((m) => setComp(() => m.PdfLab));
    }
  }, []);
  return Comp ? <Comp /> : null;
}

export function App() {
  // Keep <html lang> and the tab title in sync with the UI language.
  const lang = uiLanguage.value;
  const title = strings.value.meta.title;
  useEffect(() => {
    document.documentElement.lang = htmlLang[lang];
    document.title = title;
  }, [lang, title]);

  // First visit: the language must be chosen before anything else (locked requirement 1).
  // Dev-only tools (specimen, PDF lab) open directly so automated runs need no saved state.
  const gate = !languageChosen.value && !route.value.startsWith('dev-');
  const current = route.value === 'splash' || gate ? 'splash' : route.value;

  return (
    <>
      {current !== 'splash' && <Header />}
      <StorageNotice />
      {current === 'splash' && <SplashScreen />}
      {current === 'home' && <HomeScreen />}
      {current === 'editor' && <EditorScreen />}
      {current === 'dev-specimen' && import.meta.env.DEV && <DevSpecimen />}
      {current === 'dev-pdf-lab' && __PDF_LAB__ && <DevPdfLab />}
    </>
  );
}
