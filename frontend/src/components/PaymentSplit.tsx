"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatMoney } from "@/utils/format";
import { amountOf, hasNegative, MONEY_METHODS, toPaisa, totalOf, type SplitAmounts, type SplitMethod } from "@/utils/paymentSplit";

/**
 * One row for each way of paying, so an order can be paid in several at once.
 * "Full" or "The rest" fills a row with what the others leave, up to `expected`.
 * `khata` adds a row for the part that is not money, up to its own `expected`.
 */
export function PaymentSplit({
  idPrefix,
  amounts,
  onChange,
  expected,
  max,
  khata,
}: {
  idPrefix: string;
  amounts: SplitAmounts;
  onChange: (next: SplitAmounts) => void;
  expected: number;
  max: number;
  khata?: { label: string; expected: number };
}) {
  const { t } = useTranslation();
  const total = totalOf(amounts);
  const tooMuch = total > max;
  const rows: { value: SplitMethod; label: string; expected: number }[] = [
    ...MONEY_METHODS.map((method) => ({ ...method, expected })),
    ...(khata ? [{ value: "credit" as const, ...khata }] : []),
  ];

  return (
    <div className="space-y-2">
      <div className="divide-y rounded-xl border bg-card px-3">
        {rows.map(({ value, label, expected: rowExpected }) => {
          const left = toPaisa(rowExpected - total + amountOf(amounts, value));
          return (
            <div key={value} className="flex items-center gap-2 py-2">
              <Label htmlFor={`${idPrefix}-${value}`} className="w-14 shrink-0 text-base">
                {t(label)}
              </Label>
              <div className="relative flex-1">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">₹</span>
                <Input
                  id={`${idPrefix}-${value}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="0"
                  value={amounts[value]}
                  onChange={(e) => onChange({ ...amounts, [value]: e.target.value })}
                  aria-invalid={tooMuch || amountOf(amounts, value) < 0 || undefined}
                  aria-describedby={tooMuch ? `${idPrefix}-hint` : undefined}
                  className="h-12 pl-7 text-lg font-bold tabular-nums md:h-12 md:text-lg"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12 shrink-0"
                disabled={left <= 0 || amountOf(amounts, value) === left}
                aria-label={t("All of it by {{method}}", { method: t(label) })}
                onClick={() => onChange({ ...amounts, [value]: String(left) })}
              >
                {total > 0 && amountOf(amounts, value) !== total ? t("The rest") : t("Full")}
              </Button>
            </div>
          );
        })}
      </div>
      {(tooMuch || hasNegative(amounts)) && (
        <p id={`${idPrefix}-hint`} role="alert" className="text-sm text-destructive">
          {tooMuch
            ? t("This is {{extra}} too much. At most {{max}} can be paid on this order.", {
                extra: formatMoney(toPaisa(total - max)),
                max: formatMoney(max),
              })
            : t("An amount can't be below ₹0.")}
        </p>
      )}
    </div>
  );
}
