/**
 * Site navigation (Phase 3): the same five destinations as the approved mockups — Home,
 * Create Biodata, Templates, Features, Help — as a top bar from 1024 px and a bottom tab bar
 * below it. No login, account or theme items (D1).
 */
import type { ComponentChildren } from 'preact';
import { strings } from '../state/store';
import { Icon, type IconName } from './Icon';
import { hrefFor, navigate, route, type Route } from './router';

interface NavItem {
  route: Route;
  icon: IconName;
  /** Full label (top bar). */
  label: (t: typeof strings.value) => string;
  /** Short label (bottom tabs). */
  short: (t: typeof strings.value) => string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { route: 'home', icon: 'home', label: (t) => t.nav.home, short: (t) => t.nav.home },
  { route: 'editor', icon: 'document', label: (t) => t.nav.createBiodata, short: (t) => t.nav.biodata },
  { route: 'templates', icon: 'grid', label: (t) => t.nav.templates, short: (t) => t.nav.templates },
  { route: 'features', icon: 'bulb', label: (t) => t.nav.features, short: (t) => t.nav.features },
  { route: 'help', icon: 'help', label: (t) => t.nav.help, short: (t) => t.nav.help },
];

/**
 * Link to a route. A plain left click is handled in-app so that choosing the section you are
 * already on still scrolls to it; modified clicks (new tab, etc.) keep browser behaviour.
 */
export function RouteLink({ to, class: className, children, current, label }: { to: Route; class?: string; children: ComponentChildren; current?: boolean; label?: string | undefined }) {
  return (
    <a
      href={hrefFor(to)}
      class={className}
      aria-current={current ? 'page' : undefined}
      aria-label={label}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

/** Both form steps belong to the "Create Biodata" destination. */
function isCurrentRoute(r: Route): boolean {
  return route.value === r || (r === 'editor' && route.value === 'editor-family');
}

export function TopNav() {
  const t = strings.value;
  return (
    <nav class="top-nav" aria-label={t.nav.mainLabel}>
      <ul>
        {NAV_ITEMS.map((item) => (
          <li key={item.route}>
            <RouteLink to={item.route} class="top-nav__link" current={isCurrentRoute(item.route)}>
              <Icon name={item.icon} size={20} />
              <span>{item.label(t)}</span>
            </RouteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  const t = strings.value;
  return (
    <nav class="bottom-nav" aria-label={t.nav.mainLabel}>
      <ul>
        {NAV_ITEMS.map((item) => (
          <li key={item.route}>
            <RouteLink
              to={item.route}
              class="bottom-nav__link"
              current={isCurrentRoute(item.route)}
              label={item.short(t) === item.label(t) ? undefined : item.label(t)}
            >
              <Icon name={item.icon} size={22} />
              <span aria-hidden={item.short(t) === item.label(t) ? undefined : 'true'}>{item.short(t)}</span>
            </RouteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
