"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useConfirmSlotApi } from "@/hooks/api/orders/useOrdersApi";
import { isPendingManagerAction } from "@/utils/format";

function toDateInput(iso: string) {
  return iso.slice(0, 10);
}
function toTimeInput(iso: string) {
  return new Date(iso).toTimeString().slice(0, 5);
}

// Confirms (submit as-is) or adjusts (edit the fields first) a customer's
// proposed delivery window. Prefilled from the requested slot so the common
// case — accept as proposed — is a single click.
export function ConfirmSlotDialog({
  orderId,
  requestedSlot,
}: {
  orderId: string;
  requestedSlot: { windowStart: string; windowEnd: string };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(toDateInput(requestedSlot.windowStart));
  const [startTime, setStartTime] = useState(toTimeInput(requestedSlot.windowStart));
  const [endTime, setEndTime] = useState(toTimeInput(requestedSlot.windowEnd));
  const confirmSlot = useConfirmSlotApi();

  function handleConfirm() {
    const windowStart = new Date(`${date}T${startTime}`);
    const windowEnd = new Date(`${date}T${endTime}`);
    if (windowEnd <= windowStart) {
      toast.error(t("The window's end time must be after its start time."));
      return;
    }
    confirmSlot.mutate(
      { orderId, windowStart: windowStart.toISOString(), windowEnd: windowEnd.toISOString() },
      {
        onSuccess: (result) => {
          toast.success(
            isPendingManagerAction(result) ? t("Submitted for admin approval.") : t("Delivery slot confirmed."),
          );
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarClock className="mr-1.5 h-4 w-4" />
          {t("Confirm Slot")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Confirm Delivery Slot")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("Accept as requested, or adjust the window before confirming.")}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="confirm-slot-date">{t("Date")}</Label>
            <Input id="confirm-slot-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-slot-start">{t("Earliest")}</Label>
            <Input
              id="confirm-slot-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-slot-end">{t("Latest")}</Label>
            <Input id="confirm-slot-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleConfirm} disabled={confirmSlot.isPending}>
            {t("Confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
