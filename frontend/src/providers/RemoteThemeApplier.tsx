"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { useThemeApi } from "@/hooks/api/theme/useThemeApi";
import { THEME_TOKEN_CSS_VAR, type ThemeTokens } from "@/constant/theme";

// Applies the agency's remotely-configured theme as inline CSS custom
// properties on <html>, once per (theme data, active light/dark mode)
// change. Inline styles win over the :root/.dark rules in globals.css
// (which stay as the pre-fetch fallback), so no CSS changes are needed here
// — this is purely a "set the values higher up the cascade" mechanism.
//
// Mounted inside each portal's AuthWrapper (not the global Providers) since
// GET /theme requires an authenticated agency context — see frontend.md.
export function RemoteThemeApplier() {
  const { resolvedTheme } = useTheme();
  const { data } = useThemeApi(true);

  useEffect(() => {
    if (!data) return;
    const mode = resolvedTheme === "dark" ? "dark" : "light";
    const tokens = data[mode];
    const root = document.documentElement;
    (Object.keys(THEME_TOKEN_CSS_VAR) as (keyof ThemeTokens)[]).forEach((key) => {
      const value = tokens[key];
      if (value) root.style.setProperty(THEME_TOKEN_CSS_VAR[key], value);
    });
  }, [data, resolvedTheme]);

  return null;
}
