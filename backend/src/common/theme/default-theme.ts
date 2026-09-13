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

export const DEFAULT_THEME: { light: ThemeTokens; dark: ThemeTokens } = {
  light: {
    background: '#f8fafc',
    foreground: '#0f172a',

    card: '#ffffff',
    cardForeground: '#0f172a',

    popover: '#ffffff',
    popoverForeground: '#0f172a',

    primary: '#6366f1',
    primaryForeground: '#ffffff',

    secondary: '#eef2ff',
    secondaryForeground: '#4338ca',

    muted: '#f1f5f9',
    mutedForeground: '#64748b',

    accent: '#eef2ff',
    accentForeground: '#4f46e5',

    destructive: '#ef4444',

    border: '#e2e8f0',
    input: '#e2e8f0',
    ring: '#6366f1',
  },

  dark: {
    background: '#0b1120',
    foreground: '#f8fafc',

    card: '#111827',
    cardForeground: '#f8fafc',

    popover: '#111827',
    popoverForeground: '#f8fafc',

    primary: '#818cf8',
    primaryForeground: '#0f172a',

    secondary: '#1e293b',
    secondaryForeground: '#c7d2fe',

    muted: '#1e293b',
    mutedForeground: '#94a3b8',

    accent: '#1e1b4b',
    accentForeground: '#c7d2fe',

    destructive: '#f87171',

    border: 'rgba(148, 163, 184, 0.16)',
    input: 'rgba(148, 163, 184, 0.2)',
    ring: '#818cf8',
  },
};
