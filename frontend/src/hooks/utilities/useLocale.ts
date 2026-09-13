import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setLocale } from "@/redux/slices/locale/localeSlice";
import { LOCALE_STORAGE_KEY } from "@/constant/locale";
import type { Locale } from "@/types";

export function useLocale() {
  const locale = useAppSelector((state) => state.locale.current);
  const dispatch = useAppDispatch();

  const changeLocale = useCallback(
    (next: Locale) => {
      dispatch(setLocale(next));
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        document.documentElement.lang = next;
      }
      // Once an authenticated-user "update my locale" endpoint exists, persist
      // it server-side here too (mirrors the reference project's pattern of
      // localStorage-first, server-confirmed-once-logged-in).
    },
    [dispatch],
  );

  return { locale, changeLocale };
}
