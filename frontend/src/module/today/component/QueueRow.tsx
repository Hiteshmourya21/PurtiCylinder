import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// One thing waiting for a decision: what it is on the left, what to do about it
// on the right (below it on a phone).
export function QueueRow({
  title,
  href,
  badge,
  detail,
  highlight,
  actions,
  children,
}: {
  title: string;
  href?: string;
  badge?: ReactNode;
  detail?: ReactNode;
  // Someone is waiting for an answer, or it is urgent.
  highlight?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className={cn("rounded-lg border p-3", highlight ? "border-warn/30 bg-warn-bg" : "bg-muted/40")}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="min-w-48 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {href ? (
              <Link href={href} className="tap font-semibold hover:underline">
                {title}
              </Link>
            ) : (
              <p className="font-semibold">{title}</p>
            )}
            {badge}
          </div>
          {detail && <div className="text-sm text-muted-foreground">{detail}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">{actions}</div>}
      </div>
      {children}
    </li>
  );
}
