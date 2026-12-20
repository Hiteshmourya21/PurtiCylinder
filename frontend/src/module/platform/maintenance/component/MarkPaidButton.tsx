"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMarkMaintenancePaidApi } from "@/hooks/api/platform/useMaintenanceApi";
import { formatDate, formatMoney } from "@/utils/format";

export function MarkPaidButton({
  agencyId,
  agencyName,
  dueAt,
  amount,
}: {
  agencyId: string;
  agencyName: string;
  dueAt: string;
  amount: number;
}) {
  const { t } = useTranslation();
  const markPaid = useMarkMaintenancePaidApi();

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("Mark paid")}
        </Button>
      }
      title={t("Mark maintenance as paid?")}
      description={t(
        "{{name}}: {{amount}} that was due on {{date}}. The next payment will be due one year after that date.",
        { name: agencyName, amount: formatMoney(amount), date: formatDate(dueAt) },
      )}
      confirmLabel={t("Mark paid")}
      destructive={false}
      isPending={markPaid.isPending}
      onConfirm={(close) =>
        markPaid.mutate(
          { agencyId, dueAt },
          {
            onSuccess: () => {
              toast.success(t("Payment recorded."));
              close();
            },
          },
        )
      }
    />
  );
}
