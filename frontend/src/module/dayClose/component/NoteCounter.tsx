"use client";

import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatMoney } from "@/utils/format";
import type { NoteCount } from "@/types";
import { NOTE_VALUES, sumNotes } from "../util/notes";

// Count notes by value instead of typing one total: mistakes are easier to find.
export function NoteCounter({ notes, onChange }: { notes: NoteCount; onChange: (next: NoteCount) => void }) {
  const { t } = useTranslation();

  return (
    <fieldset>
      <legend className="font-medium">{t("Count the notes and coins")}</legend>
      <div className="mt-2 divide-y rounded-lg border">
        {NOTE_VALUES.map((value) => {
          const count = notes[value] ?? 0;
          return (
            <label key={value} className="flex items-center gap-3 px-3 py-1.5">
              <span className="w-14 font-heading font-bold tabular-nums">₹{value}</span>
              <span aria-hidden className="text-muted-foreground">
                ×
              </span>
              <Input
                inputMode="numeric"
                maxLength={5}
                value={count || ""}
                placeholder="0"
                aria-label={t("How many ₹{{value}}", { value })}
                onChange={(e) => onChange({ ...notes, [value]: Number(e.target.value.replace(/\D/g, "")) })}
                className="h-11 w-20 text-center text-base font-semibold tabular-nums"
              />
              <span className="ml-auto text-muted-foreground tabular-nums">{formatMoney(value * count)}</span>
            </label>
          );
        })}
        <div className="flex items-center justify-between bg-muted/50 px-3 py-3">
          <span className="font-medium">{t("Counted")}</span>
          <output className="font-heading text-xl font-bold tabular-nums">{formatMoney(sumNotes(notes))}</output>
        </div>
      </div>
    </fieldset>
  );
}
