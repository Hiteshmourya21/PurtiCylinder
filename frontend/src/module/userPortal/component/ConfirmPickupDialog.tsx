"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useRespondPickupRequestApi } from "@/hooks/api/pickupRequests/useUserPickupRequestsApi";
import { refName } from "@/utils/format";
import type { PickupRequest } from "@/types";

// Approving a pickup request used to silently hand over the customer's
// ENTIRE current holding of each requested type — this lets them confirm
// (and correct, e.g. if some were already used/broken) the actual count
// per type before the agent's inventory is credited. Defaults to what the
// agent asked for, which is also the most; the backend still clamps to whatever's actually on hand at approval time regardless
// of what's submitted here, so this can never overstate a pickup.
export function ConfirmPickupDialog({ request, onClose }: { request: PickupRequest; onClose: () => void }) {
  const { t } = useTranslation();
  // Older requests name no number: all the customer has.
  const asked = Object.keys(request.requestedQuantities ?? {}).length > 0 ? request.requestedQuantities! : request.snapshotQuantities;
  const respond = useRespondPickupRequestApi();
  const [quantities, setQuantities] = useState<Record<string, number>>(() => ({ ...asked }));

  function handleConfirm() {
    respond.mutate(
      { requestId: request._id, approve: true, collectedQuantities: quantities },
      { onSuccess: () => { toast.success(t("Pickup approved.")); onClose(); } },
    );
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Confirm pickup quantities")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("{{agent}} wants to pick up your empty cylinders. Confirm how many of each you're actually handing over.", {
            agent: refName(request.agent),
          })}
        </p>
        <div className="space-y-3">
          {request.cylinderTypes.map((type) => (
            <div key={type} className="flex items-center justify-between gap-3">
              <Label htmlFor={`pickup-qty-${type}`}>{type}kg</Label>
              <Input
                id={`pickup-qty-${type}`}
                type="number"
                min={0}
                max={asked[type] ?? undefined}
                className="w-24"
                value={quantities[type] ?? 0}
                onChange={(e) =>
                  setQuantities({ ...quantities, [type]: Math.min(asked[type] ?? 0, Math.max(0, Number(e.target.value) || 0)) })
                }
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={handleConfirm} disabled={respond.isPending}>
            {t("Confirm Pickup")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
