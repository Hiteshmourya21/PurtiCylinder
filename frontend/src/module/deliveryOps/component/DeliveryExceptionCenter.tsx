"use client";

import Link from "next/link";
import { AlertOctagon, Clock3, PackageX, UserX, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryExceptionsApi } from "@/hooks/api/delivery/useDeliveryOpsApi";
import { formatDateTime } from "@/utils/format";
import type { ExceptionOrderRow } from "@/types";

function OrderRow({ order, extra }: { order: ExceptionOrderRow; extra?: string }) {
  const { t } = useTranslation();
  return (
    <Link
      href={`/admin/orders/${order._id}`}
      className="flex items-center justify-between gap-3 rounded-md border p-2.5 text-sm hover:bg-muted/50"
    >
      <div className="min-w-0">
        <p className="truncate font-medium">{order.consumerName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {order.deliveryAgentName ?? "—"}
          {extra ? ` · ${extra}` : ""}
        </p>
      </div>
      {order.priority && order.priority !== "normal" && (
        <Badge variant={order.priority === "urgent" ? "destructive" : "outline"} className="shrink-0">
          {t(order.priority)}
        </Badge>
      )}
    </Link>
  );
}

function ExceptionSection({
  icon: Icon,
  title,
  orders,
  emptyLabel,
  extra,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  orders: ExceptionOrderRow[];
  emptyLabel: string;
  extra?: (order: ExceptionOrderRow) => string | undefined;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4" />
          {title}
          {orders.length > 0 && <Badge variant="secondary">{orders.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        ) : (
          orders.map((order) => <OrderRow key={order._id} order={order} extra={extra?.(order)} />)
        )}
      </CardContent>
    </Card>
  );
}

// Dispatch's "Problems" tab: late, nearly late and recently failed orders, and
// agents who are unavailable or overloaded. Nothing here acts by itself. Orders
// without an agent are on the board.
export function DeliveryExceptionCenter() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useDeliveryExceptionsApi();

  if (isError && !data) {
    return (
      <EmptyState
        title={t("Could not load this. Try again.")}
        action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
      />
    );
  }
  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  const hasAgentIssues = data.unavailableAgentsWithActiveOrders.length > 0 || data.overloadedAgents.length > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExceptionSection
          icon={AlertOctagon}
          title={t("Delayed orders")}
          orders={data.delayedOrders}
          emptyLabel={t("No orders past their deadline.")}
          extra={(o) => (o.promisedDeliveryBy ? t("due {{when}}", { when: formatDateTime(o.promisedDeliveryBy) }) : undefined)}
        />
        <ExceptionSection
          icon={Clock3}
          title={t("Due within the hour")}
          orders={data.approachingSlaOrders}
          emptyLabel={t("Nothing due within the next hour.")}
          extra={(o) => (o.promisedDeliveryBy ? t("due {{when}}", { when: formatDateTime(o.promisedDeliveryBy) }) : undefined)}
        />
        <ExceptionSection
          icon={PackageX}
          title={t("Recent failures / partial deliveries")}
          orders={data.recentFailedOrPartial}
          emptyLabel={t("No failures in the last 24 hours.")}
        />
      </div>

      {hasAgentIssues && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.unavailableAgentsWithActiveOrders.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserX className="h-4 w-4" />
                  {t("Unavailable agents holding active orders")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.unavailableAgentsWithActiveOrders.map((agent) => (
                  <div key={agent.agentId} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                    <span className="font-medium">{agent.name}</span>
                    <span className="text-muted-foreground">
                      {t("{{count}} active orders", { count: agent.activeOrderCount })}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {data.overloadedAgents.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4" />
                  {t("Overloaded agents")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.overloadedAgents.map((agent) => (
                  <div key={agent.agentId} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                    <span className="font-medium">{agent.name}</span>
                    <span className="text-muted-foreground">
                      {t("{{count}} active orders", { count: agent.activeOrderCount })}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
