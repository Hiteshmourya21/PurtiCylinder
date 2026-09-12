"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { formatCylinderMap } from "@/utils/format";
import { LedgerStatementCard } from "./LedgerStatementCard";
import { PriceOverridesForm } from "./PriceOverridesForm";

export function CustomerDetail({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const { data: customer, isLoading } = useUserDetailApi(customerId);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!customer) return <p className="text-muted-foreground">{t("Customer not found.")}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{customer.name}</h1>
        <p className="text-sm text-muted-foreground">
          {customer.email} {customer.phone ? `· ${customer.phone}` : ""}
        </p>
        {customer.address && <p className="text-sm text-muted-foreground">{customer.address}</p>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("Cylinders at Home")}</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-8 text-sm">
          <div>
            <p className="text-muted-foreground">{t("Filled")}</p>
            <p className="font-medium">{formatCylinderMap(customer.filledInventory)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("Empty")}</p>
            <p className="font-medium">{formatCylinderMap(customer.emptyInventory)}</p>
          </div>
        </CardContent>
      </Card>

      <LedgerStatementCard customerId={customerId} />
      <PriceOverridesForm customer={customer} />
    </div>
  );
}
