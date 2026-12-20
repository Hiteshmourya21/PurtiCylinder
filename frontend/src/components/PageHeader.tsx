import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  inline = false,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  // A section heading inside a page, without the full-width band.
  inline?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        // Cancels the padding of AppShell's <main>, so it must match it.
        !inline && "-mx-4 -mt-4 border-b bg-card px-4 py-4 sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-5",
      )}
    >
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
