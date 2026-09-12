"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Package } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useDeliveryOrdersListApi,
  useDeliveryPickupOrderApi,
  useDeliveryInTransitOrderApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { formatCylinderMap, formatMoney, refName } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { CompleteDeliveryDialog } from "./CompleteDeliveryDialog";

export function DeliveryOrdersList() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>("active");

  const filters = useMemo(() => ({ status: status === "active" || status === "all" ? undefined : status, limit: 50 }), [status]);
  const { data, isLoading } = useDeliveryOrdersListApi(filters);
  const { data: self } = useDeliverySelfApi();
  const pickup = useDeliveryPickupOrderApi();
  const inTransit = useDeliveryInTransitOrderApi();

  const orders = (data?.data ?? []).filter((o) =>
    status === "active" ? !["delivered", "completed", "cancelled"].includes(o.status) : true,
  );

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Deliveries")} description={t("Orders assigned to you.")} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("My Truck")}</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-8 text-sm">
          <div>
            <p className="text-muted-foreground">{t("Filled")}</p>
            <p className="font-medium">{formatCylinderMap(self?.filledInventory)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("Empty")}</p>
            <p className="font-medium">{formatCylinderMap(self?.emptyInventory)}</p>
          </div>
        </CardContent>
      </Card>

      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="active">{t("Active")}</SelectItem>
          <SelectItem value="all">{t("All")}</SelectItem>
          <SelectItem value="delivered">{t("Delivered")}</SelectItem>
          <SelectItem value="completed">{t("Completed")}</SelectItem>
        </SelectContent>
      </Select>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : orders.length === 0 ? (
        <EmptyState icon={Package} title={t("No deliveries")} description={t("You have no orders in this view.")} />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Cylinders")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order._id}>
                  <TableCell>
                    <Link href={`/delivery/orders/${order._id}`} className="font-medium hover:underline">
                      {refName(order.consumer)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {typeof order.consumer !== "string" ? order.consumer.address : ""}
                    </p>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatCylinderMap(order.originQuantity)}
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {order.status === "assigned" && (
                        <Button
                          size="sm"
                          disabled={pickup.isPending}
                          onClick={() =>
                            pickup.mutate(
                              { orderId: order._id },
                              { onSuccess: () => toast.success(t("Marked as picked up.")) },
                            )
                          }
                        >
                          {t("Start Pickup")}
                        </Button>
                      )}
                      {order.status === "pickedup" && (
                        <Button
                          size="sm"
                          disabled={inTransit.isPending}
                          onClick={() =>
                            inTransit.mutate(
                              { orderId: order._id },
                              { onSuccess: () => toast.success(t("Marked as out for delivery.")) },
                            )
                          }
                        >
                          {t("Start Delivery")}
                        </Button>
                      )}
                      {(order.status === "in-transit" || order.status === "partial-delivery") && (
                        <CompleteDeliveryDialog order={order} />
                      )}
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/delivery/orders/${order._id}`}>{t("View")}</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
