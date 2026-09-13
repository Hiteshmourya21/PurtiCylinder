"use client";

import { useEffect, type ReactNode } from "react";
import { useAppDispatch } from "@/redux/hooks";
import { setLocale } from "@/redux/slices/locale/localeSlice";
import { LOCALE_STORAGE_KEY, DEFAULT_LOCALE } from "@/constant/locale";
import type { Locale } from "@/types";

export function LocaleProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY) as Locale | null;
    const locale = stored === "en" || stored === "hi" ? stored : DEFAULT_LOCALE;
    dispatch(setLocale(locale));
    document.documentElement.lang = locale;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return children;
}
