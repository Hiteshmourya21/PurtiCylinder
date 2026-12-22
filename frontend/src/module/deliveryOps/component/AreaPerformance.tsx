"use client";

import { MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAreaPerformanceApi } from "@/hooks/api/delivery/useDeliveryOpsApi";

// Delivery Pro's area-wise performance breakdown (expansion, cut from the
// original delivery-operations phase to keep that phase's scope sane) —
// groups Order.area (a free-text snapshot of the customer's area at
// placement time, see User.area) and shows delayed/on-time rates per area.
// Orders whose customer had no area set land in the "Unspecified" row —
// admins who haven't started using the Area field yet will see everything
// there, which is expected, not a bug.
export function AreaPerformance() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useAreaPerformanceApi();

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (!data) return <LoadError onRetry={refetch} />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title={t("No area figures yet")}
        description={t("Set an area on each customer to compare areas here.")}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MapPin className="h-4 w-4" />
          {t("Area-wise Performance")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Area")}</TableHead>
                <TableHead className="text-right">{t("Orders")}</TableHead>
                <TableHead className="text-right">{t("Delivered")}</TableHead>
                <TableHead className="text-right">{t("Delayed Rate")}</TableHead>
                <TableHead className="text-right">{t("On-Time Rate")}</TableHead>
                <TableHead className="text-right">{t("Avg. Completion")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.area ?? "unspecified"}>
                  <TableCell>
                    {row.area ?? <Badge variant="outline">{t("Unspecified")}</Badge>}
                  </TableCell>
                  <TableCell label={t("Orders")} className="text-right">{row.ordersAssigned}</TableCell>
                  <TableCell label={t("Delivered")} className="text-right">{row.delivered}</TableCell>
                  <TableCell label={t("Delayed Rate")} className="text-right">
                    <span className={row.delayedRate > 20 ? "text-destructive font-medium" : undefined}>
                      {row.delayedRate}%
                    </span>
                  </TableCell>
                  <TableCell label={t("On-Time Rate")} className="text-right">
                    {row.onTimeDeliveryRate != null ? `${row.onTimeDeliveryRate}%` : t("N/A")}
                  </TableCell>
                  <TableCell label={t("Avg. Completion")} className="text-right">
                    {row.avgCompletionMinutes != null
                      ? t("{{minutes}} min", { minutes: row.avgCompletionMinutes })
                      : t("N/A")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
