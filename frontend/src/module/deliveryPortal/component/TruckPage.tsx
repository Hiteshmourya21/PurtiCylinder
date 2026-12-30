"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryOrdersListApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliveryPickupRequestsListApi } from "@/hooks/api/pickupRequests/useDeliveryPickupRequestsApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, refName } from "@/utils/format";
import { spareFilled } from "../util/agentRun";
import { CashLink } from "./CashLink";
import { RequestPickupDialog } from "./RequestPickupDialog";
import { ReturnStockDialog } from "./ReturnStockDialog";

const REQUEST_STATUS = {
  pending: { label: "Waiting", variant: "warning" },
  approved: { label: "Approved", variant: "default" },
  rejected: { label: "Declined", variant: "destructive" },
} as const;

export function TruckPage() {
  const { t } = useTranslation();
  const { data: self, isLoading, refetch } = useDeliverySelfApi();
  const { data: myOrders } = useDeliveryOrdersListApi({ limit: 100 });
  const { data: pickupRequests } = useDeliveryPickupRequestsListApi({ limit: 5 });
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();

  const filled = self?.filledInventory ?? {};
  const empty = self?.emptyInventory ?? {};
  const faulty = self?.faultyInventory ?? {};
  const hasFaulty = totalCylinders(faulty) > 0;
  const types = [
    ...new Set([...(agencyConfig?.businessConfig.cylinderTypes ?? []), ...Object.keys(filled), ...Object.keys(empty), ...Object.keys(faulty)]),
  ].filter((type, _, all) => all.length <= 4 || filled[type] || empty[type] || faulty[type]);
  const spare = myOrders ? spareFilled(filled, myOrders.data) : {};

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Truck")} description={t("What you are carrying now.")} />
      <CashLink />

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : !self ? (
        <LoadError onRetry={refetch} />
      ) : (
        <Card>
          <CardContent>
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-left text-sm text-muted-foreground">
                  <th className="pb-2 font-medium">{t("Size")}</th>
                  <th className="pb-2 text-right font-medium">{t("Filled")}</th>
                  <th className="pb-2 text-right font-medium">{t("Empty")}</th>
                  {hasFaulty && <th className="pb-2 text-right font-medium">{t("Faulty")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {types.map((type) => (
                  <tr key={type} className="text-lg font-bold">
                    <th scope="row" className="py-3 text-left">
                      {type} kg
                    </th>
                    <td className="text-right">{filled[type] ?? 0}</td>
                    <td className="text-right">{empty[type] ?? 0}</td>
                    {hasFaulty && <td className="text-right text-destructive">{faulty[type] ?? 0}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {totalCylinders(spare) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Spare filled cylinders")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-lg font-bold">{formatCylinderMap(spare)}</p>
            <p className="text-muted-foreground">
              {t("No loaded order needs these. Use them for another order, or return them.")}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-2 sm:grid-cols-3">
        <RequestPickupDialog />
        <ReturnStockDialog kind="empty" available={empty} />
        {totalCylinders(spare) > 0 && <ReturnStockDialog kind="filled" available={spare} />}
        {hasFaulty && <ReturnStockDialog kind="faulty" available={faulty} />}
      </div>

      {pickupRequests && pickupRequests.data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Recent Pickup Requests")}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {pickupRequests.data.map((request) => (
              <div key={request._id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{refName(request.customer)}</span>
                  <span className="text-muted-foreground">
                    {request.cylinderTypes.map((type) => `${type} kg`).join(", ")}
                  </span>
                </span>
                <Badge variant={REQUEST_STATUS[request.status].variant}>{t(REQUEST_STATUS[request.status].label)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
