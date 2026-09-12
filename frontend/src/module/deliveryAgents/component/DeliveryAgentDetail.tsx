"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { formatCylinderMap, formatMoney } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";

export function DeliveryAgentDetail({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const { data: agent, isLoading } = useUserDetailApi(agentId);
  const { data: orders } = useOrdersListApi({ deliveryAgent: agentId, limit: 100 });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!agent) return <p className="text-muted-foreground">{t("Delivery agent not found.")}</p>;

  const assignedOrders = orders?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{agent.name}</h1>
          <p className="text-sm text-muted-foreground">
            {agent.email} {agent.phone ? `· ${agent.phone}` : ""}
          </p>
        </div>
        <Badge variant={agent.isAvailable === false ? "secondary" : "outline"}>
          {agent.isAvailable === false ? t("On delivery") : t("Available")}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("Truck Inventory")}</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-8 text-sm">
          <div>
            <p className="text-muted-foreground">{t("Filled")}</p>
            <p className="font-medium">{formatCylinderMap(agent.filledInventory)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("Empty")}</p>
            <p className="font-medium">{formatCylinderMap(agent.emptyInventory)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Assigned Orders")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Order")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignedOrders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    {t("No orders assigned.")}
                  </TableCell>
                </TableRow>
              )}
              {assignedOrders.map((order) => (
                <TableRow key={order._id}>
                  <TableCell className="font-mono text-xs">
                    <Link href={`/admin/orders/${order._id}`} className="text-primary hover:underline">
                      #{order._id.slice(-6).toUpperCase()}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
