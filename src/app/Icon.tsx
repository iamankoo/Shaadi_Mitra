/**
 * Inline line icons (24 × 24, stroke = currentColor) for navigation, buttons and features.
 * Drawn in-house to match the mockups' outline style — no icon library, no network requests.
 * Decorative by default (`aria-hidden`); the surrounding control carries the accessible name.
 */
const PATHS = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9v11h4.5v-6h4v6h4.5V9',
  document: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6M9 9h2',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.3-2.5 3.9M12 17h.01',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  palette:
    'M12 3a9 9 0 0 0 0 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.5-9-7.5zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01',
  download: 'M12 3v12M7 10l5 5 5-5M5 20h14',
  check: 'M5 12.5 10 17l9-10',
  crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z',
  flower: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9V3M12 21v-6M9 12H3M21 12h-6M9.9 9.9 6 6M18 18l-3.9-3.9M14.1 9.9 18 6M6 18l3.9-3.9',
  diamond: 'M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 18M15 3l-3 18',
  leaf: 'M5 21c0-9 5-15 15-16-1 10-7 15-15 16zM5 21l9-9',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  chevronDown: 'M6 9l6 6 6-6',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, class: className }: { name: IconName; size?: number; class?: string }) {
  return (
    <svg
      class={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Two interlocking wedding rings, used in the gold dividers of the splash and hero. */
export function Rings({ size = 34 }: { size?: number }) {
  return (
    <svg class="rings" width={size} height={Math.round(size * 0.74)} viewBox="0 -4 34 25" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true" focusable="false">
      <circle cx="12" cy="11" r="8.5" />
      <circle cx="22" cy="11" r="8.5" />
      <path d="M12-3.4 14.4-.8 12 1.8 9.6-.8zM22-3.4 24.4-.8 22 1.8 19.6-.8z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Gold divider: line · rings · line (decorative). */
export function RingDivider() {
  return (
    <div class="ring-divider" aria-hidden="true">
      <span class="ring-divider__line" />
      <Rings />
      <span class="ring-divider__line" />
    </div>
  );
}
