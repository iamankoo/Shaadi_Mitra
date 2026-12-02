import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { EditorScreen } from '../features/form/EditorScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { SplashScreen } from '../features/splash/SplashScreen';
import { htmlLang } from '../i18n';
import { languageChosen, strings, uiLanguage } from '../state/store';
import { Footer } from './Footer';
import { Header } from './Header';
import { BottomNav } from './nav';
import { HOME_SECTIONS, isHomeRoute, navigationTick, route, type Route } from './router';
import { StorageNotice } from './StorageNotice';
import { PetalLayer } from '../features/petals/PetalLayer';
import { intensityForRoute } from '../features/petals/screens';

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

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Which screen a route shows (homepage sections share the homepage). */
function screenOf(r: Route): string {
  return isHomeRoute(r) ? 'home' : r === 'editor-family' ? 'editor' : r;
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
  const current: Route = route.value === 'splash' || gate ? 'splash' : route.value;
  const screen = screenOf(current);

  // Scroll on every navigation: to the section for Templates/Features/Help, otherwise to the
  // top. When the screen itself changes, move focus to it (keyboard and screen-reader users).
  const lastScreen = useRef<string | null>(null);
  const tick = navigationTick.value;
  useEffect(() => {
    const behavior: ScrollBehavior = prefersReducedMotion() || lastScreen.current !== screen ? 'auto' : 'smooth';
    const sectionId = current in HOME_SECTIONS ? HOME_SECTIONS[current as keyof typeof HOME_SECTIONS] : null;
    const target = sectionId ? document.getElementById(sectionId) : null;
    if (target) {
      // Below-the-fold sections render lazily (content-visibility in home.css); render them all
      // before jumping to one, so every section above the target has its real height.
      document.querySelector('.home')?.classList.add('home--all-rendered');
      target.scrollIntoView({ behavior, block: 'start' });
    } else window.scrollTo({ top: 0, behavior });
    if (lastScreen.current !== null && lastScreen.current !== screen) {
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
    }
    lastScreen.current = screen;
  }, [current, tick, screen]);

  const site = screen === 'home' || screen === 'editor';

  return (
    <>
      {current !== 'splash' && <Header />}
      <StorageNotice />
      {current === 'splash' && <SplashScreen />}
      {screen === 'home' && <HomeScreen />}
      {screen === 'editor' && <EditorScreen />}
      {current === 'dev-specimen' && import.meta.env.DEV && <DevSpecimen />}
      {current === 'dev-pdf-lab' && __PDF_LAB__ && <DevPdfLab />}
      {site && <Footer />}
      {current !== 'splash' && <BottomNav />}
      {/* One falling-flowers layer for the whole app; its density follows the screen. */}
      <PetalLayer intensity={intensityForRoute(current)} />
    </>
  );
}
