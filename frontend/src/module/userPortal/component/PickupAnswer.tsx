"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRespondPickupRequestApi } from "@/hooks/api/pickupRequests/useUserPickupRequestsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PickupRequest } from "@/types";
import { ConfirmPickupDialog } from "./ConfirmPickupDialog";

/** The customer's yes or no to an agent who wants their empty cylinders. */
export function PickupAnswer({ request }: { request: PickupRequest }) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const respond = useRespondPickupRequestApi();
  return (
    <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
      <Button
        size="sm"
        variant="outline"
        disabled={respond.isPending}
        onClick={() =>
          respond.mutate(
            { requestId: request._id, approve: false },
            { onSuccess: () => toast.success(t("Request declined.")) },
          )
        }
      >
        {t("Decline")}
      </Button>
      <Button size="sm" disabled={respond.isPending} onClick={() => setIsConfirming(true)}>
        {t("Approve")}
      </Button>
      {isConfirming && <ConfirmPickupDialog request={request} onClose={() => setIsConfirming(false)} />}
    </div>
  );
}
