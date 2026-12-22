import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  hint,
}: {
  label: string;
  /** Leave it out until it is known: a placeholder shows, never a wrong zero. */
  value?: string | number;
  icon?: LucideIcon;
  tone?: "default" | "success" | "warning" | "destructive";
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 sm:py-1">
        <div className="min-w-0">
          <p className="text-sm leading-tight text-muted-foreground">{label}</p>
          <div
            className={cn(
              "mt-1.5 font-heading text-xl sm:text-2xl font-bold tracking-tight tabular-nums",
              tone === "success" && "text-good",
              tone === "warning" && "text-warn",
              tone === "destructive" && "text-destructive",
            )}
          >
            {value ?? <Skeleton className="h-7 w-20" />}
          </div>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {Icon && (
          <div className="shrink-0 rounded-lg max-sm:hidden bg-accent p-2.5 text-accent-foreground">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
