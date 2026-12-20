"use client";

import Link from "next/link";
import { ShoppingCart, Wallet, Flame, Package } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/KpiCard";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserOrdersListApi } from "@/hooks/api/orders/useUserOrdersApi";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { formatCylinderMap, formatDate, formatMoney, refName, sumCylinderMaps } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { PickupRequestsCard } from "./PickupRequestsCard";

const ACTIVE_STATUSES = ["pending", "assigned", "pickedup", "in-transit"];

export function UserDashboard() {
  const { t } = useTranslation();
  const { data: self } = useUserSelfApi();
  const { data: orders, isLoading } = useUserOrdersListApi({ limit: 10 });
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  const allOrders = orders?.data ?? [];
  const activeOrders = allOrders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const cylindersAtHome = sumCylinderMaps(self?.filledInventory, self?.emptyInventory);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t("Welcome")}, ${self?.name ?? ""}`}
        description={t("Here's what's happening with your cylinders and orders.")}
        actions={
          <Button asChild>
            <Link href="/user/order">
              <ShoppingCart className="mr-1 h-4 w-4" /> {t("Order Cylinders")}
            </Link>
          </Button>
        }
      />

      <PickupRequestsCard />

      <div className="grid grid-cols-2 gap-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3 sm:gap-4">
        <KpiCard label={t("Active Orders")} value={activeOrders.length} icon={Package} />
        {hasUdhar && (
          <KpiCard
            label={t("Udhar Balance")}
            value={formatMoney(self?.udharBalanceCache ?? 0)}
            icon={Wallet}
            tone={self?.udharBalanceCache ? "destructive" : "default"}
          />
        )}
        <KpiCard label={t("Cylinders at Home")} value={formatCylinderMap(cylindersAtHome)} icon={Flame} />
      </div>

      {activeOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Active Orders")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {activeOrders.map((order) => (
              <Link
                key={order._id}
                href={`/user/orders/${order._id}`}
                className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent"
              >
                <div>
                  <p className="font-medium">{formatCylinderMap(order.originQuantity)}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                </div>
                <OrderStatusBadge status={order.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("Recent Orders")}</CardTitle>
          <Link href="/user/orders" className="text-sm text-link hover:underline">
            {t("View all")}
          </Link>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : allOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("You haven't placed any orders yet.")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Cylinders")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="text-right">{t("Amount")}</TableHead>
                  <TableHead>{t("Agent")}</TableHead>
                  <TableHead>{t("Placed")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allOrders.slice(0, 5).map((order) => (
                  <TableRow key={order._id}>
                    <TableCell>
                      <Link href={`/user/orders/${order._id}`} className="font-medium hover:underline">
                        {formatCylinderMap(order.originQuantity)}
                      </Link>
                    </TableCell>
                    <TableCell label={t("Status")}>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                    <TableCell label={t("Agent")} className="text-sm text-muted-foreground">
                      {order.deliveryAgent ? refName(order.deliveryAgent) : "—"}
                    </TableCell>
                    <TableCell label={t("Placed")} className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
