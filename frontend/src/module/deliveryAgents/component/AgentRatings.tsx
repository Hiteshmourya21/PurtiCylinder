"use client";

import Link from "next/link";
import { Stars } from "@/components/Stars";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgentRatingsApi } from "@/hooks/api/orders/useOrdersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate } from "@/utils/format";

export function AgentRatings({ agentId, filters }: { agentId: string; filters: { from?: string; to?: string } }) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useAgentRatingsApi(agentId, filters);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Customer ratings")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError ? (
          <Button variant="outline" onClick={() => refetch()}>
            {t("Try again")}
          </Button>
        ) : !data ? (
          <Skeleton className="h-16 w-full" />
        ) : data.count === 0 || data.average === null ? (
          <p className="text-muted-foreground">{t("No ratings in these dates yet.")}</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="font-heading text-3xl font-bold tabular-nums">{data.average.toFixed(1)}</span>
              <div>
                <Stars value={data.average} />
                <p className="text-sm text-muted-foreground">{t("{{count}} ratings", { count: data.count })}</p>
              </div>
            </div>
            <ul className="divide-y border-t">
              {data.latest.map((rating) => (
                <li key={rating.order} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/admin/orders/${rating.order}`} className="font-medium hover:underline">
                      {rating.customerName}
                    </Link>
                    {rating.note && <p className="break-words">{rating.note}</p>}
                    <p className="text-sm text-muted-foreground">{formatDate(rating.ratedAt)}</p>
                  </div>
                  <Stars value={rating.stars} />
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
