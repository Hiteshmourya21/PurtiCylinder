"use client";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** The last row of a page: the next page starts after it. */
export interface FeedPosition {
  at: string;
  id: string;
}

/** Newer and Older, for a list put together from several records, which has no page numbers. */
export function FeedPager({
  passed,
  onChange,
  page,
}: {
  /** One entry for each page behind this one. */
  passed: FeedPosition[];
  onChange: (next: FeedPosition[]) => void;
  page: { data: { _id: string; at: string }[]; hasMore: boolean } | undefined;
}) {
  const { t } = useTranslation();
  const last = page?.data.at(-1);
  if (passed.length === 0 && !page?.hasMore) return null;
  return (
    <div className="flex justify-between gap-2">
      <Button variant="outline" disabled={passed.length === 0} onClick={() => onChange(passed.slice(0, -1))}>
        {t("Newer")}
      </Button>
      <Button
        variant="outline"
        disabled={!page?.hasMore || !last}
        onClick={() => last && onChange([...passed, { at: last.at, id: last._id }])}
      >
        {t("Older")}
      </Button>
    </div>
  );
}
