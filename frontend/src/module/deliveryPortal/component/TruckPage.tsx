"use client";

import Link from "next/link";
import { ChevronRight, Warehouse as WarehouseIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/LoadError";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryOrdersListApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliveryPickupRequestsListApi } from "@/hooks/api/pickupRequests/useDeliveryPickupRequestsApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, pickupQuantityText, refId, refName } from "@/utils/format";
import type { PickupRequest } from "@/types";
import { isOnTruck, spareFilled } from "../util/agentRun";
import { CashLink } from "./CashLink";
import { CollectUdharDialog } from "./CollectUdharDialog";
import { RequestPickupDialog } from "./RequestPickupDialog";
import { TruckStockDialog } from "./TruckStockDialog";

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

  // Only for a customer without a phone: usually it is the customer.
  const whoAnswers = (request: PickupRequest) => {
    if (!request.noPhone) return null;
    if (request.status === "pending") return t("Your agency must approve it");
    if (!request.answeredBy || refId(request.answeredBy) === self?._id) return t("Customer has no phone");
    return t("Answered by {{name}}", { name: refName(request.answeredBy) });
  };

  const filled = self?.filledInventory ?? {};
  const empty = self?.emptyInventory ?? {};
  const faulty = self?.faultyInventory ?? {};
  const hasFaulty = totalCylinders(faulty) > 0;
  const types = [
    ...new Set([...(agencyConfig?.businessConfig.cylinderTypes ?? []), ...Object.keys(filled), ...Object.keys(empty), ...Object.keys(faulty)]),
  ].filter((type, _, all) => all.length <= 4 || filled[type] || empty[type] || faulty[type]);
  const spare = myOrders ? spareFilled(filled, myOrders.data) : {};
  const kept = Object.fromEntries(
    Object.entries(filled)
      .map(([type, qty]) => [type, qty - (spare[type] ?? 0)] as const)
      .filter(([, qty]) => qty > 0),
  );
  const keptFor = (myOrders?.data ?? []).filter(
    (order) => isOnTruck(order) && Object.keys(kept).some((type) => (order.quantity[type] ?? 0) > 0),
  );

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Truck")} help={TUTORIALS.delivery.truck} description={t("What you are carrying now.")} />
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

      {keptFor.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Kept for loaded orders")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-lg font-bold">{formatCylinderMap(kept)}</p>
            <ul className="divide-y">
              {keptFor.map((order) => (
                <li key={order._id}>
                  <Link href={`/delivery/orders/${order._id}`} className="flex min-h-12 items-center gap-3">
                    <span className="min-w-0 flex-1 truncate">
                      #{order._id.slice(-6).toUpperCase()} · {refName(order.consumer)}
                    </span>
                    <span className="text-muted-foreground">{formatCylinderMap(order.quantity)}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            <p id="kept-hint" className="text-muted-foreground">
              {t("You can return these only after the order is delivered, cancelled or given to another agent.")}
            </p>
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
        {agencyConfig?.businessConfig.agentsCanLoadSpare && <TruckStockDialog kind="load" />}
        {agencyConfig?.features.udharManagement && agencyConfig.businessConfig.agentsCanCollectUdhar !== false && (
          <CollectUdharDialog />
        )}
        <RequestPickupDialog />
        <TruckStockDialog kind="empty" available={empty} />
        {totalCylinders(spare) > 0 ? (
          <TruckStockDialog kind="filled" available={spare} />
        ) : (
          totalCylinders(filled) > 0 && (
            <Button variant="outline" className="h-12 text-base" disabled aria-describedby="kept-hint">
              <WarehouseIcon className="mr-1 h-4 w-4" /> {t("Return Filled")}
            </Button>
          )
        )}
        {hasFaulty && <TruckStockDialog kind="faulty" available={faulty} />}
      </div>

      {pickupRequests && pickupRequests.data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Empties asked from customers")}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {pickupRequests.data.map((request) => (
              <div key={request._id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{refName(request.customer)}</span>
                  <span className="text-muted-foreground">
                    {[pickupQuantityText(request), whoAnswers(request)].filter(Boolean).join(" · ")}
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
