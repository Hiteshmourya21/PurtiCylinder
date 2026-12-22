"use client";

import { LoadError } from "@/components/LoadError";
import { Skeleton } from "@/components/ui/skeleton";

/** For a part of a page that has no data yet: grey while it loads, then a way to try again. */
export function SectionPending({ query }: { query: { isLoading: boolean; refetch: () => unknown } }) {
  return query.isLoading ? <Skeleton className="h-32 w-full" /> : <LoadError onRetry={query.refetch} />;
}
