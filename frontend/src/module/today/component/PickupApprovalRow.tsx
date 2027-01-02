"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useAnswerPickupRequestApi } from "@/hooks/api/pickupRequests/usePickupRequestsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import type { PickupRequest } from "@/types";
import { formatCylinderMap, formatRelativeTime, refId, refName } from "@/utils/format";
import { QueueRow } from "./QueueRow";

/** An agent wants empties from a customer who can't approve it. The office answers instead. */
export function PickupApprovalRow({ request }: { request: PickupRequest }) {
  const { t } = useTranslation();
  return (
    <QueueRow
      highlight
      title={t("{{agent}} wants to collect empties", { agent: refName(request.agent) })}
      href={`/admin/customers/${refId(request.customer)}`}
      detail={[
        formatCylinderMap(request.requestedQuantities),
        refName(request.customer),
        t("Customer has no phone"),
        t("Waiting"),
        formatRelativeTime(request.createdAt),
      ].join(" · ")}
      actions={<PickupApprovalDialog request={request} />}
    />
  );
}

function PickupApprovalDialog({ request }: { request: PickupRequest }) {
  const { t } = useTranslation();
  const asked = request.requestedQuantities ?? {};
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState(asked);
  const answer = useAnswerPickupRequestApi();
  const tooMany = Object.keys(asked).some((type) => (quantities[type] ?? 0) > asked[type]);

  function handleAnswer(approve: boolean) {
    answer.mutate(
      { requestId: request._id, approve, collectedQuantities: approve ? quantities : undefined },
      {
        onSuccess: () => {
          toast.success(approve ? t("Pickup approved.") : t("Request rejected."));
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuantities(asked);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">{t("Review")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Empties from {{name}}", { name: refName(request.customer) })}</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground">
          {t("{{agent}} says the customer has no phone. When you approve, the empties move to the agent's truck.", {
            agent: refName(request.agent),
          })}
        </p>
        <CylinderQuantityFields
          cylinderTypes={Object.keys(asked)}
          values={quantities}
          onChange={setQuantities}
          hintFor={(type) =>
            [
              t("{{count}} asked", { count: asked[type] }),
              t("{{held}} with the customer", { held: request.snapshotQuantities[type] ?? 0 }),
            ].join(" · ")
          }
        />
        <DialogFooter>
          <Button variant="outline" disabled={answer.isPending} onClick={() => handleAnswer(false)}>
            {t("Reject")}
          </Button>
          <Button
            disabled={answer.isPending || tooMany || totalCylinders(quantities) === 0}
            onClick={() => handleAnswer(true)}
          >
            {t("Approve")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
