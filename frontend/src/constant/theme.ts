// Mirrors backend/src/common/theme/default-theme.ts exactly — this is the
// pre-fetch/fallback value (also hardcoded as the literal color values in
// globals.css) so there's never a flash of unstyled content before GET
// /theme resolves post-login.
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

export interface ResolvedTheme {
  light: ThemeTokens;
  dark: ThemeTokens;
}

// Maps our ThemeTokens keys to the actual CSS custom property names used in
// globals.css (see the `:root` / `.dark` blocks — e.g. `--primary`).
export const THEME_TOKEN_CSS_VAR: Record<keyof ThemeTokens, string> = {
  background: "--background",
  foreground: "--foreground",
  card: "--card",
  cardForeground: "--card-foreground",
  popover: "--popover",
  popoverForeground: "--popover-foreground",
  primary: "--primary",
  primaryForeground: "--primary-foreground",
  secondary: "--secondary",
  secondaryForeground: "--secondary-foreground",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  destructive: "--destructive",
  border: "--border",
  input: "--input",
  ring: "--ring",
};

// Only these are exposed in the branding settings UI — the full token set
// exists for extensibility, but asking an agency admin to pick 18 colors
// isn't "easy to use". Picking a primary brand color and deriving accent
// automatically covers the common case.
export const EDITABLE_THEME_TOKENS: (keyof ThemeTokens)[] = ["primary", "primaryForeground"];
