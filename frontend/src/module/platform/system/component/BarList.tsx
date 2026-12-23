import Link from "next/link";

export interface BarRow {
  key: string;
  label: string;
  /** Sets the length of the bar. */
  amount: number;
  /** Written at the end of the row. */
  value: string;
  detail?: string;
  href?: string;
}

/** Amounts compared as bars, the longest being the largest amount. */
export function BarList({ rows }: { rows: BarRow[] }) {
  const largest = Math.max(1, ...rows.map((row) => row.amount));
  return (
    <ul className="space-y-3">
      {rows.map(({ key, label, amount, value, detail, href }) => (
        <li key={key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            {href ? (
              <Link href={href} className="tap min-w-0 truncate font-medium text-link hover:underline">
                {label}
              </Link>
            ) : (
              <span className="min-w-0 truncate">{label}</span>
            )}
            <span className="shrink-0 font-medium tabular-nums">{value}</span>
          </div>
          <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(amount / largest) * 100}%` }} />
          </div>
          {detail && <p className="mt-1 text-xs text-muted-foreground tabular-nums">{detail}</p>}
        </li>
      ))}
    </ul>
  );
}
