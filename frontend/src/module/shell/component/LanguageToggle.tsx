"use client";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/hooks/utilities/useLocale";
import { SUPPORTED_LOCALES } from "@/constant/locale";

export function LanguageToggle() {
  const { locale, changeLocale } = useLocale();

  return (
    <div className="flex items-center gap-1 rounded-md border p-0.5">
      {SUPPORTED_LOCALES.map((option) => (
        <Button
          key={option.code}
          type="button"
          size="sm"
          variant={locale === option.code ? "default" : "ghost"}
          className="h-7 px-2 text-xs"
          onClick={() => changeLocale(option.code)}
        >
          {option.nativeLabel}
        </Button>
      ))}
    </div>
  );
}
