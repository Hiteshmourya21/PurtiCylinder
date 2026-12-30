"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRejectCompletionApi } from "@/hooks/api/orders/useOrdersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** Says no to an agent who asked to complete the order. Yes is the normal "complete" button. */
export function RejectCompletionButton({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const reject = useRejectCompletionApi();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={reject.isPending}
      onClick={() => reject.mutate({ orderId }, { onSuccess: () => toast.success(t("Request rejected.")) })}
    >
      {t("Reject")}
    </Button>
  );
}
