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
    background: '#ffffff',
    foreground: '#252525',
    card: '#ffffff',
    cardForeground: '#252525',
    popover: '#ffffff',
    popoverForeground: '#252525',
    primary: '#2563eb',
    primaryForeground: '#ffffff',
    secondary: '#f5f5f5',
    secondaryForeground: '#343434',
    muted: '#f5f5f5',
    mutedForeground: '#8f8f8f',
    accent: '#f0f4ff',
    accentForeground: '#2563eb',
    destructive: '#dc2626',
    border: '#ebebeb',
    input: '#ebebeb',
    ring: '#2563eb',
  },
  dark: {
    background: '#252525',
    foreground: '#fbfbfb',
    card: '#343434',
    cardForeground: '#fbfbfb',
    popover: '#343434',
    popoverForeground: '#fbfbfb',
    primary: '#3b82f6',
    primaryForeground: '#ffffff',
    secondary: '#454545',
    secondaryForeground: '#fbfbfb',
    muted: '#454545',
    mutedForeground: '#b5b5b5',
    accent: '#1e3a8a',
    accentForeground: '#dbeafe',
    destructive: '#f87171',
    border: 'rgba(255,255,255,0.1)',
    input: 'rgba(255,255,255,0.15)',
    ring: '#3b82f6',
  },
};
