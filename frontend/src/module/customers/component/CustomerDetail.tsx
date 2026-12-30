"use client";

import { Calendar, ClipboardList, IndianRupee, Wallet } from "lucide-react";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CallButton } from "@/components/CallButton";
import { DisableLoginToggle } from "@/components/DisableLoginToggle";
import { KpiCard } from "@/components/KpiCard";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatCylinderMap, formatDate, formatMoney, realEmail, sumCylinderMaps } from "@/utils/format";
import { balanceCard } from "@/utils/khata";
import { udharReminderMessage } from "@/utils/whatsapp";
import { OrderHistoryTable } from "@/module/orders/component/OrderHistoryTable";
import { PersonPermissions } from "@/module/users/component/PersonPermissions";
import { ProfileEditForm } from "@/module/users/component/ProfileEditForm";
import { InventoryAdjustmentDialog } from "@/module/inventoryAdjustments/component/InventoryAdjustmentDialog";
import { InventoryAdjustmentHistory } from "@/module/inventoryAdjustments/component/InventoryAdjustmentHistory";
import { DeletePersonCard, DeletionNotice } from "@/module/accountDeletion/component/PersonDeletion";
import { InviteCustomerDialog } from "./InviteCustomerDialog";
import { LedgerStatementCard } from "./LedgerStatementCard";
import { PriceOverridesForm } from "./PriceOverridesForm";
import { UdharLimitForm } from "./UdharLimitForm";
import { CustomerTrends } from "@/components/LazyCharts";

const ORDERS_LOADED = 100;

export function CustomerDetail({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const { data: customer, isLoading, error, refetch } = useUserDetailApi(customerId);
  const ordersQuery = useOrdersListApi({ consumer: customerId, limit: ORDERS_LOADED });
  const orders = ordersQuery.data;
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!customer) return <LoadError error={error} notFound={t("Customer not found.")} onRetry={refetch} />;

  const isDeleted = !!customer.deletedAt;
  const udharBalance = customer.udharBalanceCache ?? 0;
  const recentOrders = orders?.data ?? [];
  const totalOrders = orders?.total ?? 0;
  // amountCollected reflects real money already taken, regardless of
  // whether the order has finished the two-step verification yet — only a
  // cancelled order's collected amount shouldn't count as "spent".
  const spent = recentOrders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.amountCollected, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ href: "/admin/customers", label: t("Back to customers") }}
        title={customer.name}
        description={isDeleted ? undefined : [customer.phone, customer.address, realEmail(customer.email)].filter(Boolean).join(" · ")}
        actions={
          <>
            <Badge variant={customer.isActive ? "default" : "secondary"}>
              {customer.isActive ? t("Active") : t("Inactive")}
            </Badge>
            {customer.phone && <CallButton phone={customer.phone} />}
            {agencyConfig && hasUdhar && udharBalance > 0 && (
              <WhatsAppButton
                label="Udhar reminder"
                phone={customer.phone}
                message={udharReminderMessage(t, {
                  name: customer.name,
                  balance: udharBalance,
                  agencyName: agencyConfig.agency.name,
                })}
              />
            )}
            {!customer.legalConsent && <InviteCustomerDialog customer={customer} />}
            {!isDeleted && <DisableLoginToggle user={customer} role="consumer" />}
          </>
        }
      />

      <DeletionNotice user={customer} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {(hasUdhar || udharBalance < 0) && <KpiCard {...balanceCard(t, udharBalance)} icon={Wallet} />}
        <KpiCard label={t("Total Orders")} value={orders?.total} icon={ClipboardList} />
        <KpiCard
          label={
            totalOrders > ORDERS_LOADED
              ? t("Spent, last {{count}} orders", { count: ORDERS_LOADED })
              : t("Total Spent")
          }
          value={orders && formatMoney(spent)}
          icon={IndianRupee}
        />
        <KpiCard
          label={t("Last Order")}
          value={orders && (recentOrders[0] ? formatDate(recentOrders[0].createdAt) : t("Never"))}
          icon={Calendar}
        />
      </div>

      <Tabs key={isDeleted ? "deleted" : "active"} defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">{t("Orders")}</TabsTrigger>
          {(hasUdhar || udharBalance < 0) && <TabsTrigger value="khata">{t("Khata")}</TabsTrigger>}
          <TabsTrigger value="cylinders">{t("Cylinders")}</TabsTrigger>
          {!isDeleted && <TabsTrigger value="pricing">{t("Pricing")}</TabsTrigger>}
          {!isDeleted && <TabsTrigger value="profile">{t("Profile")}</TabsTrigger>}
          <TabsTrigger value="trends">{t("Trends")}</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="pt-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("Order History")}</CardTitle>
            </CardHeader>
            <CardContent>
              {orders ? (
                <OrderHistoryTable orders={recentOrders} emptyText={t("No orders placed yet.")} />
              ) : (
                <SectionPending query={ordersQuery} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {hasUdhar && (
          <TabsContent value="khata" className="space-y-4 pt-2">
            <LedgerStatementCard customer={customer} />
            {!isDeleted && <UdharLimitForm customer={customer} />}
          </TabsContent>
        )}

        <TabsContent value="cylinders" className="space-y-4 pt-2">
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
            <CardContent>
              {/* A customer's own cylinders are never split filled/empty in any
                  UI — that distinction only matters for warehouse/truck stock
                  the agency actually manages. The adjustment dialog above is a
                  more granular admin correction tool and does operate on the
                  underlying filled/empty split. */}
              <p className="font-heading text-xl font-bold">
                {formatCylinderMap(sumCylinderMaps(customer.filledInventory, customer.emptyInventory))}
              </p>
            </CardContent>
          </Card>
          {hasDeliveryPro && <InventoryAdjustmentHistory targetUserId={customerId} />}
        </TabsContent>

        <TabsContent value="pricing" className="pt-2">
          <PriceOverridesForm customer={customer} />
        </TabsContent>

        <TabsContent value="profile" className="space-y-4 pt-2">
          <PersonPermissions user={customer} />
          <ProfileEditForm user={customer} role="consumer" showLocation showGst={!!agencyConfig?.businessConfig.gst} />
          {customer.legalConsent && <InviteCustomerDialog customer={customer} />}
          <DeletePersonCard user={customer} />
        </TabsContent>

        <TabsContent value="trends" className="pt-2">
          <CustomerTrends orders={recentOrders} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
