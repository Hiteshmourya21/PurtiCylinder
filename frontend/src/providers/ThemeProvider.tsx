"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

// Light/dark toggle via next-themes for now (class-based, respects system
// preference, no FOUC). The reference project fetches a remotely-configurable
// theme from the backend for per-agency branding — worth adding once
// white-labeling (see futureImprovement.md) is actually needed; this is
// sufficient for the foundation phase.
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem {...props}>
      {children}
    </NextThemesProvider>
  );
}
