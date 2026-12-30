"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useVisitAgainApi } from "@/hooks/api/orders/useOrdersApi";

export function VisitAgainButton({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const visitAgain = useVisitAgainApi();
  return (
    <Button
      size="sm"
      disabled={visitAgain.isPending}
      onClick={() =>
        visitAgain.mutate({ orderId }, { onSuccess: () => toast.success(t("The agent will try again.")) })
      }
    >
      {t("Try again")}
    </Button>
  );
}
