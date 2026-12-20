"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useInventoryAdjustmentsListApi } from "@/hooks/api/inventoryAdjustments/useInventoryAdjustmentsApi";
import { formatDateTime, refName } from "@/utils/format";

export function InventoryAdjustmentHistory({ targetUserId }: { targetUserId: string }) {
  const { t } = useTranslation();
  const { data } = useInventoryAdjustmentsListApi(targetUserId);
  const adjustments = data?.data ?? [];

  if (adjustments.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Inventory Adjustments")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Date")}</TableHead>
                <TableHead>{t("Changes")}</TableHead>
                <TableHead>{t("Reason")}</TableHead>
                <TableHead>{t("Warehouse Offset")}</TableHead>
                <TableHead>{t("By")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {adjustments.map((adj) => (
                <TableRow key={adj._id}>
                  <TableCell className="text-sm whitespace-nowrap">{formatDateTime(adj.createdAt)}</TableCell>
                  <TableCell label={t("Changes")} className="text-sm">
                    {adj.changes.map((c, i) => (
                      <div key={i}>
                        {c.cylinderType}kg ({t(c.stockType)}): {c.quantityBefore} → {c.quantityAfter} (
                        {c.delta > 0 ? `+${c.delta}` : c.delta})
                      </div>
                    ))}
                  </TableCell>
                  <TableCell label={t("Reason")} className="max-w-48 text-sm text-muted-foreground">{adj.reason}</TableCell>
                  <TableCell label={t("Warehouse Offset")}>
                    {adj.adjustWarehouse ? (
                      <Badge variant="outline">{refName(adj.warehouse)}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">{t("None")}</span>
                    )}
                  </TableCell>
                  <TableCell label={t("By")} className="text-sm">{refName(adj.performedBy)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
