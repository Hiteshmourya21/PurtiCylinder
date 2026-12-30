"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Choices } from "@/components/Choices";
import { FAILED_VISIT_LABEL } from "@/constant/failedVisit";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryVisitFailedApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import type { FailedVisitReason, Order } from "@/types";

const REASONS = (Object.keys(FAILED_VISIT_LABEL) as FailedVisitReason[]).map((value) => ({
  value,
  label: FAILED_VISIT_LABEL[value],
}));

export function VisitFailedDialog({ order }: { order: Order }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<FailedVisitReason>("not_home");
  const [note, setNote] = useState("");
  const report = useDeliveryVisitFailedApi();
  const noteMissing = reason === "other" && !note.trim();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full text-base">
          {t("Could not deliver")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Why could you not deliver?")}</DialogTitle>
        </DialogHeader>
        <Choices idPrefix="visit-failed" value={reason} onChange={setReason} options={REASONS} />
        <div className="space-y-1.5">
          <Label htmlFor="visit-note">
            {reason === "other" ? t("What happened? The customer can see this.") : t("Note (optional). The customer can see it.")}
          </Label>
          <Textarea
            id="visit-note"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-16"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {t("Keep the cylinders on your truck. Your agency decides what happens next.")}
        </p>
        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={report.isPending || noteMissing}
            onClick={() =>
              report.mutate(
                { orderId: order._id, reason, note: note.trim() || undefined },
                {
                  onSuccess: () => {
                    toast.success(t("Your agency has been told."));
                    setOpen(false);
                    router.push("/delivery/orders");
                  },
                },
              )
            }
          >
            {t("Tell my agency")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
