"use client";

import Link from "next/link";
import { Flame, Package, RotateCcw, ShoppingCart, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { KpiCard } from "@/components/KpiCard";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { ORDER_AGAIN_PATH } from "@/constant/orderLink";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { useUserOrdersListApi } from "@/hooks/api/orders/useUserOrdersApi";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { OrderStepper } from "@/module/orders/component/OrderStepper";
import { formatCylinderMap, formatMoney, sumCylinderMaps } from "@/utils/format";
import { balanceCard } from "@/utils/khata";
import { currentOrder, lastOrderQuantity } from "../util/customerOrders";
import { OrderRow } from "./OrderRow";
import { PickupRequestsCard } from "./PickupRequestsCard";

export function UserDashboard() {
  const { t } = useTranslation();
  const { data: self } = useUserSelfApi();
  const { data, isLoading, refetch } = useUserOrdersListApi({ limit: 10 });
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  const balance = self?.udharBalanceCache ?? 0;
  const orders = data?.data ?? [];
  const current = currentOrder(orders);
  const lastQuantity = lastOrderQuantity(orders, agencyConfig?.businessConfig.cylinderTypes ?? []);
  const canRepeat = !current && Object.keys(lastQuantity).length > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${t("Welcome")}, ${self?.name ?? ""}`}
        help={TUTORIALS.user.order}
        description={t("Here's what's happening with your cylinders and orders.")}
      />

      <PickupRequestsCard />

      {isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : !data ? (
        <EmptyState
          icon={Package}
          title={t("Could not load your orders")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : (
        current && (
          <section aria-labelledby="current-order" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="current-order" className="text-lg font-bold">
                {t("Current order")}
              </h2>
              <span className="font-semibold">{formatCylinderMap(current.originQuantity)}</span>
            </div>
            <OrderStepper status={current.status} />
            <Button asChild className="h-12 w-full text-base">
              <Link href={`/user/orders/${current._id}`}>
                {current.status === "delivered" ? t("Confirm Delivery") : t("Track order")}
              </Link>
            </Button>
          </section>
        )
      )}

      {canRepeat && (
        <Button asChild className="h-auto min-h-12 w-full text-base whitespace-normal">
          <Link href={ORDER_AGAIN_PATH}>
            <RotateCcw className="h-5 w-5" /> {t("Order the same again")} ({formatCylinderMap(lastQuantity)})
          </Link>
        </Button>
      )}
      <Button asChild variant={current || canRepeat ? "outline" : "default"} className="h-12 w-full text-base">
        <Link href="/user/order">
          <ShoppingCart className="h-5 w-5" /> {t("Order Cylinders")}
        </Link>
      </Button>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 [&>:only-child]:col-span-2">
        {(hasUdhar || balance < 0) && (
          <KpiCard {...balanceCard(t, balance)} value={self && formatMoney(Math.abs(balance))} icon={Wallet} />
        )}
        <KpiCard
          label={t("Cylinders at Home")}
          value={self && formatCylinderMap(sumCylinderMaps(self.filledInventory, self.emptyInventory))}
          icon={Flame}
        />
      </div>

      {data && (
        <Card className={orders.length > 0 ? "pb-0" : undefined}>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>{t("Recent Orders")}</CardTitle>
            <Link href="/user/orders" className="tap text-sm text-link hover:underline">
              {t("View all")}
            </Link>
          </CardHeader>
          {orders.length > 0 ? (
            <ul className="divide-y border-t">
              {orders.slice(0, 3).map((order) => (
                <OrderRow key={order._id} order={order} />
              ))}
            </ul>
          ) : (
            <CardContent className="text-muted-foreground">{t("You haven't placed any orders yet.")}</CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
