"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useVerifyAdminOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { isPendingManagerAction } from "@/utils/format";

export function VerifyOrderButton({
  orderId,
  label,
  size,
  className,
}: {
  orderId: string;
  label: string;
  size?: "sm";
  className?: string;
}) {
  const { t } = useTranslation();
  const verify = useVerifyAdminOrderApi();

  return (
    <Button
      size={size}
      className={className}
      disabled={verify.isPending}
      onClick={() =>
        verify.mutate(
          { orderId },
          {
            onSuccess: (result) =>
              isPendingManagerAction(result)
                ? toast.info(t("Submitted for admin approval."))
                : toast.success(t("Order verified and completed.")),
          },
        )
      }
    >
      {t(label)}
    </Button>
  );
}
