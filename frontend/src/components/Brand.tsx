// The cylinder mark with a name beside it: ours, or the agency's own.
export function Brand({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <svg viewBox="0 0 24 24" aria-hidden className="h-7 w-7 shrink-0">
        <rect width="24" height="24" rx="7" fill="var(--primary)" />
        <path
          d="M9.5 6h5M10.5 6v2.2M13.5 6v2.2M8 18.5h8M8 11a2.8 2.8 0 0 1 2.8-2.8h2.4A2.8 2.8 0 0 1 16 11v5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 16z"
          fill="none"
          stroke="var(--primary-foreground)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="truncate font-heading text-base font-bold">{name}</span>
    </span>
  );
}
