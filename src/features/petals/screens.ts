/** Which floral intensity each route uses (settings live in engine.ts → SCREEN_INTENSITY). */
import type { Route } from '../../app/router';
import { SCREEN_INTENSITY, type Intensity, type ScreenKind } from './engine';

export function screenKindForRoute(route: Route): ScreenKind {
  switch (route) {
    case 'splash':
      return 'splash';
    case 'templates':
      return 'gallery';
    case 'home':
    case 'features':
    case 'help':
      return 'home';
    // The Create Biodata screen hosts the form (Phase 4); preview (Phase 5) and customization
    // (Phase 7) get their own routes later and map to 'preview' / 'customize'.
    case 'editor':
    case 'editor-family':
      return 'form';
    case 'dev-specimen':
    case 'dev-pdf-lab':
      return 'dev';
  }
}

export function intensityForRoute(route: Route): Intensity {
  return SCREEN_INTENSITY[screenKindForRoute(route)];
}
