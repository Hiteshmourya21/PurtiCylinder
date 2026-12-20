"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { OrderStatus } from "@/types";

const STEPS = ["Placed", "Assigned", "Picked up", "On the way", "Delivered", "Completed"];
const CURRENT_STEP: Partial<Record<OrderStatus, number>> = {
  pending: 0,
  assigned: 1,
  pickedup: 2,
  "in-transit": 3,
  "partial-delivery": 3,
  delivered: 4,
  completed: 5,
};

// Where the order is now. A cancelled order has no place in this line: its
// status badge and the activity log say what happened.
export function OrderStepper({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  const current = CURRENT_STEP[status];
  if (current === undefined) return null;

  return (
    <ol className="isolate flex rounded-xl border bg-card px-1 py-4 sm:px-4">
      {STEPS.map((step, index) => {
        const isDone = index < current || status === "completed";
        const isCurrent = index === current;
        return (
          <li key={step} aria-current={isCurrent ? "step" : undefined} className="relative flex-1 text-center">
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-3 right-1/2 h-0.5 w-full",
                  index <= current ? "bg-primary" : "bg-border",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative z-10 mx-auto flex size-6 items-center justify-center rounded-full border-2 bg-card",
                (isDone || isCurrent) && "border-primary",
                isDone && "bg-primary text-primary-foreground",
              )}
            >
              {isDone ? <Check className="size-3.5" /> : isCurrent && <span className="size-2 rounded-full bg-primary" />}
            </span>
            <span
              className={cn(
                "mt-1.5 block px-0.5 text-[11px] leading-tight sm:text-sm",
                isCurrent ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {t(step)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
