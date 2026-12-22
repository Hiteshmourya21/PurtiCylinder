"use client";

import { toast } from "sonner";
import { PackagePlus, Ban } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAddOnsListApi, useDeleteAddOnApi } from "@/hooks/api/platform/useAddOnsApi";
import { formatMoney } from "@/utils/format";
import { ADDON_FEATURE_KEY_LABELS, type AddOnFeatureKey } from "../constant/addOnFeatureKeys";
import { AddOnFormDialog } from "./AddOnFormDialog";

export function AddOnsTable() {
  const { t } = useTranslation();
  const { data: addOns, isLoading, refetch } = useAddOnsListApi(true);
  const deactivateAddOn = useDeleteAddOnApi();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Add-ons")}
        description={t("Paid extras agencies can opt into, independent of their plan.")}
        actions={<AddOnFormDialog />}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !addOns ? (
        <LoadError onRetry={refetch} />
      ) : !addOns || addOns.length === 0 ? (
        <EmptyState
          icon={PackagePlus}
          title={t("No add-ons yet")}
          description={t("Create your first add-on to get started.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Features Unlocked")}</TableHead>
                <TableHead>{t("Billing Period")}</TableHead>
                <TableHead className="text-right">{t("Price")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {addOns.map((addOn) => (
                <TableRow key={addOn._id}>
                  <TableCell className="font-medium">{addOn.name}</TableCell>
                  <TableCell label={t("Features Unlocked")}>
                    <div className="flex flex-wrap gap-1">
                      {addOn.features.map((feature) => (
                        <Badge key={feature} variant="outline">
                          {t(ADDON_FEATURE_KEY_LABELS[feature as AddOnFeatureKey] ?? feature)}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell label={t("Billing Period")} className="capitalize">{t(addOn.billingPeriod)}</TableCell>
                  <TableCell label={t("Price")} className="text-right">{formatMoney(addOn.price)}</TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={addOn.isActive ? "default" : "secondary"}>
                      {addOn.isActive ? t("Active") : t("Deactivated")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <AddOnFormDialog addOn={addOn} />
                      {addOn.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={deactivateAddOn.isPending}
                          onClick={() =>
                            deactivateAddOn.mutate(
                              { id: addOn._id },
                              { onSuccess: () => toast.success(t("Add-on deactivated.")) },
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
