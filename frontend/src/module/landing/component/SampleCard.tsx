import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A piece of the app with made-up data. Hide it from screen readers: the text beside it carries the meaning. */
export function SampleCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid w-full max-w-xs gap-2.5 rounded-2xl bg-card p-4 text-[15px] text-card-foreground short:gap-1.5 short:p-2.5 short:text-[13px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export const chip = "rounded-full px-2.5 py-0.5 text-xs font-medium";
export const line = "flex items-center justify-between gap-3";
