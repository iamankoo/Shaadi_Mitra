/**
 * Minimal hash router: a handful of screens don't need a routing library, and hash URLs work on
 * any static host without rewrite rules.
 *
 * `templates`, `features` and `help` are sections of the homepage (owner decision, Phase 0
 * question 3): they render the homepage and scroll to that section, so the navigation links
 * survive refresh and browser back/forward.
 */
import { signal } from '@preact/signals';

export type Route =
  | 'splash'
  | 'home'
  | 'templates'
  | 'features'
  | 'help'
  | 'editor'
  /** Step 2 of the details form (Family Details); step 1 is 'editor'. */
  | 'editor-family'
  | 'dev-specimen'
  | 'dev-pdf-lab';

const PATHS: Record<Route, string> = {
  splash: '#/welcome',
  home: '#/',
  templates: '#/templates',
  features: '#/features',
  help: '#/help',
  editor: '#/create',
  'editor-family': '#/create/family',
  'dev-specimen': '#/dev/specimen',
  'dev-pdf-lab': '#/dev/pdf-lab',
};

/** Homepage section routes and the id of the section each one scrolls to. */
export const HOME_SECTIONS = {
  templates: 'templates',
  features: 'features',
  help: 'help',
} as const satisfies Partial<Record<Route, string>>;
export type HomeSection = keyof typeof HOME_SECTIONS;

export function isHomeRoute(r: Route): r is 'home' | HomeSection {
  return r === 'home' || r in HOME_SECTIONS;
}

/** `devMode` enables the dev-only routes (`dev-*`); otherwise they fall back to home. */
export function parseHash(hash: string, devMode: boolean): Route {
  const h = hash === '' || hash === '#' ? '#/' : hash;
  for (const [route, path] of Object.entries(PATHS) as [Route, string][]) {
    if (h === path) return route.startsWith('dev-') && !devMode ? 'home' : route;
  }
  return 'home';
}

export function hrefFor(route: Route): string {
  return PATHS[route];
}

export const route = signal<Route>('home');
/** Increments on every navigation request, so re-selecting the current route still scrolls. */
export const navigationTick = signal(0);

export function startRouter(devMode: boolean): () => void {
  const sync = () => {
    route.value = parseHash(location.hash, devMode);
    navigationTick.value++;
  };
  sync();
  window.addEventListener('hashchange', sync);
  return () => window.removeEventListener('hashchange', sync);
}

export function navigate(to: Route): void {
  if (location.hash !== PATHS[to]) location.hash = PATHS[to];
  else {
    route.value = to;
    navigationTick.value++;
  }
}
