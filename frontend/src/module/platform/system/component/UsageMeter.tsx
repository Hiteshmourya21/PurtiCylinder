import { cn } from "@/lib/utils";

// From here on it is time to do something about it.
export const WARN_AT = 70;
const URGENT_AT = 90;

export function UsageMeter({ label, percent }: { label: string; percent: number }) {
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(percent))}
      className="mt-3 h-3 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn(
          "h-full rounded-full bg-good",
          percent >= WARN_AT && "bg-warn",
          percent >= URGENT_AT && "bg-destructive",
        )}
        style={{ width: `${Math.min(100, Math.max(1, percent))}%` }}
      />
    </div>
  );
}
