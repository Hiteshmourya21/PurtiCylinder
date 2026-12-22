"use client";

import { toast } from "sonner";
import { CreditCard, Ban } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { usePlansListApi, useDeletePlanApi } from "@/hooks/api/platform/usePlansApi";
import { formatMoney } from "@/utils/format";
import { PlanFormDialog } from "./PlanFormDialog";

export function PlansTable() {
  const { t } = useTranslation();
  const { data: plans, isLoading, refetch } = usePlansListApi(true);
  const deactivatePlan = useDeletePlanApi();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Plans")}
        description={t("Subscription tiers agencies can be assigned to.")}
        actions={<PlanFormDialog />}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !plans ? (
        <LoadError onRetry={refetch} />
      ) : !plans || plans.length === 0 ? (
        <EmptyState icon={CreditCard} title={t("No plans yet")} description={t("Create your first plan to get started.")} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Slug")}</TableHead>
                <TableHead>{t("Billing Period")}</TableHead>
                <TableHead className="text-right">{t("Price")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.map((plan) => (
                <TableRow key={plan._id}>
                  <TableCell className="font-medium">
                    {plan.name} {plan.isDefault && <Badge variant="outline" className="ml-1">{t("Default Plan")}</Badge>}
                  </TableCell>
                  <TableCell label={t("Slug")} className="font-mono text-xs text-muted-foreground">{plan.slug}</TableCell>
                  <TableCell label={t("Billing Period")} className="capitalize">{t(plan.billingPeriod === "one-time" ? "One time" : plan.billingPeriod)}</TableCell>
                  <TableCell label={t("Price")} className="text-right">
                    {formatMoney(plan.price)}
                    {!!plan.maintenancePrice && (
                      <span className="block text-xs text-muted-foreground">
                        {t("+ {{amount}} a year after year one", { amount: formatMoney(plan.maintenancePrice) })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={plan.isActive ? "default" : "secondary"}>
                      {plan.isActive ? t("Active") : t("Deactivated")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <PlanFormDialog plan={plan} />
                      {plan.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={deactivatePlan.isPending}
                          onClick={() =>
                            deactivatePlan.mutate(
                              { id: plan._id },
                              { onSuccess: () => toast.success(t("Plan deactivated.")) },
                            )
                          }
                        >
                          <Ban className="mr-1 h-4 w-4" /> {t("Deactivate")}
                        </Button>
                      )}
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
