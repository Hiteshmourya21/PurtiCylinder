"use client";

import Link from "next/link";
import { ArrowLeft, ClipboardList, IndianRupee, Wallet, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/components/KpiCard";
import { DisableLoginToggle } from "@/components/DisableLoginToggle";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatCylinderMap, formatDate, formatMoney, sumCylinderMaps } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { ProfileEditForm } from "@/module/users/component/ProfileEditForm";
import { InventoryAdjustmentDialog } from "@/module/inventoryAdjustments/component/InventoryAdjustmentDialog";
import { InventoryAdjustmentHistory } from "@/module/inventoryAdjustments/component/InventoryAdjustmentHistory";
import { LedgerStatementCard } from "./LedgerStatementCard";
import { PriceOverridesForm } from "./PriceOverridesForm";
import { UdharLimitForm } from "./UdharLimitForm";
import { CustomerTrends } from "./CustomerTrends";

export function CustomerDetail({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const { data: customer, isLoading } = useUserDetailApi(customerId);
  const { data: orders } = useOrdersListApi({ consumer: customerId, limit: 100 });
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!customer) return <p className="text-muted-foreground">{t("Customer not found.")}</p>;

  const allOrders = orders?.data ?? [];
  // amountCollected reflects real money already taken, regardless of
  // whether the order has finished the two-step verification yet — only a
  // cancelled order's collected amount shouldn't count as "spent".
  const totalSpent = allOrders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.amountCollected, 0);
  const lastOrder = allOrders[0];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/customers"
          className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("Back to customers")}
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{customer.name}</h1>
            <p className="text-sm text-muted-foreground">
              {customer.email} {customer.phone ? `· ${customer.phone}` : ""}
            </p>
            {customer.address && <p className="text-sm text-muted-foreground">{customer.address}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={customer.isActive ? "default" : "secondary"}>
              {customer.isActive ? t("Active") : t("Inactive")}
            </Badge>
            <DisableLoginToggle user={customer} role="consumer" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t("Total Orders")} value={allOrders.length} icon={ClipboardList} />
        <KpiCard label={t("Total Spent")} value={formatMoney(totalSpent)} icon={IndianRupee} tone="success" />
        {hasUdhar && (
          <KpiCard
            label={t("Udhar Balance")}
            value={formatMoney(customer.udharBalanceCache ?? 0)}
            icon={Wallet}
            tone={customer.udharBalanceCache ? "destructive" : "default"}
          />
        )}
        <KpiCard
          label={t("Last Order")}
          value={lastOrder ? formatDate(lastOrder.createdAt) : t("Never")}
          icon={Calendar}
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t("Overview")}</TabsTrigger>
          <TabsTrigger value="trends">{t("Trends")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 pt-4">
          <ProfileEditForm user={customer} role="consumer" showLocation />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("Cylinders at Home")}</CardTitle>
              {hasDeliveryPro && (
                <InventoryAdjustmentDialog
                  targetUserId={customerId}
                  targetType="customer"
                  currentFilled={customer.filledInventory ?? {}}
                  currentEmpty={customer.emptyInventory ?? {}}
                />
              )}
            </CardHeader>
            <CardContent className="text-sm">
              {/* A customer's own cylinders are never split filled/empty in any
                  UI — that distinction only matters for warehouse/truck stock
                  the agency actually manages. The adjustment dialog above is a
                  more granular admin correction tool and does operate on the
                  underlying filled/empty split. */}
              <p className="font-medium">
                {formatCylinderMap(sumCylinderMaps(customer.filledInventory, customer.emptyInventory))}
              </p>
            </CardContent>
          </Card>

          {hasDeliveryPro && <InventoryAdjustmentHistory targetUserId={customerId} />}

          {hasUdhar && <LedgerStatementCard customerId={customerId} />}

          <Card>
            <CardHeader>
              <CardTitle>{t("Order History")}</CardTitle>
            </CardHeader>
            <CardContent>
              {allOrders.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No orders placed yet.")}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Order")}</TableHead>
                      <TableHead>{t("Cylinders")}</TableHead>
                      <TableHead>{t("Status")}</TableHead>
                      <TableHead className="text-right">{t("Amount")}</TableHead>
                      <TableHead>{t("Placed")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allOrders.slice(0, 10).map((order) => (
                      <TableRow key={order._id}>
                        <TableCell>
                          <Link href={`/admin/orders/${order._id}`} className="font-mono text-xs text-link hover:underline">
                            #{order._id.slice(-6).toUpperCase()}
                          </Link>
                        </TableCell>
                        <TableCell label={t("Cylinders")} className="text-sm text-muted-foreground">
                          {formatCylinderMap(order.originQuantity)}
                        </TableCell>
                        <TableCell label={t("Status")}>
                          <OrderStatusBadge status={order.status} />
                        </TableCell>
                        <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                        <TableCell label={t("Placed")} className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {hasUdhar && <UdharLimitForm customer={customer} />}
          <PriceOverridesForm customer={customer} />
        </TabsContent>

        <TabsContent value="trends" className="pt-4">
          <CustomerTrends orders={allOrders} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
