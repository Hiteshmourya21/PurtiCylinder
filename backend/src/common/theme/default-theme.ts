// Single source of truth for the app's default color tokens, mirrored on the
// frontend (constant/theme.ts) as the pre-fetch/fallback value so there's
// never a flash of unstyled content before GET /theme resolves. An agency's
// `theme.light`/`theme.dark` overrides are shallow-merged on top of this by
// AgenciesService.getResolvedTheme() — an agency only needs to store the
// handful of tokens it actually customizes (usually just `primary`).
//
// Values are plain CSS color strings (hex here, but any valid CSS color
// works) — the frontend applies them as inline custom properties, so no
// color-space conversion is needed anywhere in this pipeline.
export interface ThemeTokens {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  border: string;
  input: string;
  ring: string;
}

// Keep in step with `:root` and `.dark` in frontend/src/app/globals.css.
// `accent` follows `primary`, so an agency that only sets its brand colour
// doesn't end up with orange tints.
export const DEFAULT_THEME: { light: ThemeTokens; dark: ThemeTokens } = {
  light: {
    background: '#f7f7f8',
    foreground: '#111318',
    card: '#ffffff',
    cardForeground: '#111318',
    popover: '#ffffff',
    popoverForeground: '#111318',
    primary: '#c8460c',
    primaryForeground: '#ffffff',
    secondary: '#f7f7f8',
    secondaryForeground: '#111318',
    muted: '#f7f7f8',
    mutedForeground: '#5a6170',
    accent: 'color-mix(in srgb, var(--primary) 8%, #ffffff)',
    accentForeground: 'color-mix(in srgb, var(--primary) 80%, #000000)',
    destructive: '#c81e1e',
    border: '#e5e7eb',
    input: '#8b919d',
    ring: '#3d5afe',
  },

  dark: {
    background: '#0c0e12',
    foreground: '#f1f2f4',
    card: '#16191f',
    cardForeground: '#f1f2f4',
    popover: '#16191f',
    popoverForeground: '#f1f2f4',
    primary: '#c8460c',
    primaryForeground: '#ffffff',
    secondary: '#1d2129',
    secondaryForeground: '#f1f2f4',
    muted: '#1d2129',
    mutedForeground: '#a7adb9',
    accent: 'color-mix(in srgb, var(--primary) 22%, #16191f)',
    accentForeground: 'color-mix(in srgb, var(--primary) 45%, #ffffff)',
    destructive: '#ff9c9c',
    border: '#2b303a',
    input: '#6b7280',
    ring: '#7d90ff',
  },
};
