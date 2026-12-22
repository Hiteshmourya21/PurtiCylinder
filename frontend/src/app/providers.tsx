"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider as ReduxProvider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "@/components/ui/sonner";
import { WakingUpScreen } from "@/components/WakingUpScreen";
import { TooltipProvider } from "@/components/ui/tooltip";
import { store } from "@/redux/store";
import { AppBackButton } from "@/providers/AppBackButton";
import { AppLook } from "@/providers/AppLook";
import { LocaleProvider } from "@/providers/LocaleProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { keepTypedFieldVisible } from "@/utils/keyboard";
import { reportUncaughtErrors } from "@/utils/errorReporting/reportError";
import { captureNativeMessagesGlobally, isInNativeShell } from "@/utils/nativeBridge";

// Single composition root, matching the reference project's pattern: one
// Redux store, one QueryClient for the whole app. Per-portal auth gating
// (AdminAuthWrapper, and its /user /delivery /utility siblings once built)
// lives in each portal's own route-group layout instead of here, since
// Next.js App Router layouts already give us that scoping natively — the
// reference project's manual `pathname.startsWith(...)` branch inside
// providers.tsx was a workaround for a setup that didn't have that available.
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );

  // Mounted unconditionally, before any portal's auth state resolves — see
  // captureNativeMessagesGlobally's own comment for why this can't live
  // inside a per-portal AuthWrapper instead.
  useEffect(() => captureNativeMessagesGlobally(), []);

  useEffect(() => reportUncaughtErrors(), []);

  // Turns on the `in-app` CSS variant. A browser makes the page shorter for
  // the keyboard by itself; the app doesn't (utils/keyboard.ts).
  useEffect(() => {
    if (!isInNativeShell()) return;
    document.documentElement.dataset.shell = "app";
    return keepTypedFieldVisible();
  }, []);

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LocaleProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          </LocaleProvider>
          <WakingUpScreen />
          <AppLook />
          <AppBackButton />
          <Toaster richColors position="top-right" />
        </ThemeProvider>
        {process.env.NODE_ENV !== "production" && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </ReduxProvider>
  );
}
