import { useCallback } from "react";
import { useAppSelector } from "@/redux/hooks";
import { HI_TRANSLATIONS } from "@/constant/translations/hi";
import { HI_ERRORS } from "@/constant/translations/hiErrors";

// t("English text") -> looks up the Hindi translation when locale is "hi",
// otherwise returns the literal. Falls back to the literal whenever a key is
// missing, so a raw/missing-key string is never shown to a user. Supports
// {{param}} interpolation. See constant/translations/hi.ts for style notes.
export function useTranslation() {
  const locale = useAppSelector((state) => state.locale.current);

  const t = useCallback(
    (source: string, params?: Record<string, string | number>) => {
      let text = locale === "hi" ? (HI_TRANSLATIONS[source] ?? source) : source;
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          text = text.replaceAll(`{{${key}}}`, String(value));
        }
      }
      return text;
    },
    [locale],
  );

  /** For an error from the backend: by its message, else by its code. */
  const tError = useCallback(
    ({ code, message }: { code: string; message: string }) =>
      locale === "hi" ? (HI_TRANSLATIONS[message] ?? HI_ERRORS[code] ?? message) : message,
    [locale],
  );

  return { t, tError, locale };
}
