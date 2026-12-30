"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackageCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useUserPickupRequestsListApi,
  useRespondPickupRequestApi,
} from "@/hooks/api/pickupRequests/useUserPickupRequestsApi";
import { pickupQuantityText, refName } from "@/utils/format";
import { ConfirmPickupDialog } from "./ConfirmPickupDialog";
import type { PickupRequest } from "@/types";

// Surfaced prominently on the dashboard — a pending request means a
// delivery agent is waiting on the customer's word before anything moves,
// so this shouldn't get buried below order history.
export function PickupRequestsCard() {
  const { t } = useTranslation();
  const { data } = useUserPickupRequestsListApi({ status: "pending", limit: 10 });
  const respond = useRespondPickupRequestApi();
  const [confirmingRequest, setConfirmingRequest] = useState<PickupRequest | null>(null);

  const pending = data?.data ?? [];
  if (pending.length === 0) return null;

  return (
    <Card className="border-primary/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <PackageCheck className="h-4 w-4" /> {t("Empty cylinders to give back")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {pending.map((request) => (
          <div key={request._id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
            <div>
              <p className="font-medium">
                {t("{{agent}} wants to collect empty cylinders", { agent: refName(request.agent) })}
              </p>
              <p className="text-xs text-muted-foreground">
                {pickupQuantityText(request)}
              </p>
            </div>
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
              <Button size="sm" disabled={respond.isPending} onClick={() => setConfirmingRequest(request)}>
                {t("Approve")}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>

      {confirmingRequest && (
        <ConfirmPickupDialog request={confirmingRequest} onClose={() => setConfirmingRequest(null)} />
      )}
    </Card>
  );
}
