/**
 * Minimal hash router: four screens don't need a routing library, and hash URLs work on any
 * static host without rewrite rules.
 */
import { signal } from '@preact/signals';

export type Route = 'splash' | 'home' | 'editor' | 'dev-specimen';

const PATHS: Record<Route, string> = {
  splash: '#/welcome',
  home: '#/',
  editor: '#/create',
  'dev-specimen': '#/dev/specimen',
};

export function parseHash(hash: string, devMode: boolean): Route {
  const h = hash === '' || hash === '#' ? '#/' : hash;
  for (const [route, path] of Object.entries(PATHS) as [Route, string][]) {
    if (h === path) return route === 'dev-specimen' && !devMode ? 'home' : route;
  }
  return 'home';
}

export function hrefFor(route: Route): string {
  return PATHS[route];
}

export const route = signal<Route>('home');

export function startRouter(devMode: boolean): () => void {
  const sync = () => {
    route.value = parseHash(location.hash, devMode);
  };
  sync();
  window.addEventListener('hashchange', sync);
  return () => window.removeEventListener('hashchange', sync);
}

export function navigate(to: Route): void {
  if (location.hash !== PATHS[to]) location.hash = PATHS[to];
  else route.value = to;
}
