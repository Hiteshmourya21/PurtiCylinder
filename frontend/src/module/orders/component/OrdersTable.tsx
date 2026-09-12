"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useOrdersListApi, useCancelOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { formatCylinderMap, formatDate, formatMoney } from "@/utils/format";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { AssignAgentDialog } from "./AssignAgentDialog";
import { PlaceOrderDialog } from "./PlaceOrderDialog";

export function OrdersTable() {
  const { t } = useTranslation();
  const { data: orders, isLoading } = useOrdersListApi();
  const { data: customers } = useUsersListApi("consumer");
  const { data: agents } = useUsersListApi("delivery_agent");
  const cancelOrder = useCancelOrderApi();

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    customers?.forEach((c) => map.set(c._id, c.name));
    agents?.forEach((a) => map.set(a._id, a.name));
    return map;
  }, [customers, agents]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("Orders")}</h1>
        <PlaceOrderDialog />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Cylinders")}</TableHead>
                <TableHead>{t("Agent")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Payment")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead>{t("Placed")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">
                    {t("No orders yet.")}
                  </TableCell>
                </TableRow>
              )}
              {orders?.map((order) => (
                <TableRow key={order._id}>
                  <TableCell className="font-medium">{nameById.get(order.consumer) ?? "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatCylinderMap(order.originQuantity)}
                  </TableCell>
                  <TableCell>
                    {order.deliveryAgent ? (
                      nameById.get(order.deliveryAgent)
                    ) : order.status === "pending" ? (
                      <AssignAgentDialog orderId={order._id} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    {order.status !== "delivered" && order.status !== "cancelled" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={cancelOrder.isPending}
                        onClick={() =>
                          cancelOrder.mutate(
                            { orderId: order._id },
                            { onSuccess: () => toast.success(t("Order cancelled.")) },
                          )
                        }
                      >
                        {t("Cancel")}
                      </Button>
                    )}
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
