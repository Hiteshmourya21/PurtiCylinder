"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateDemoRequestApi } from "@/hooks/api/platform/useDemoRequestsApi";
import type { DemoRequest, DemoRequestStatus } from "@/types";
import { DEMO_OUTCOMES, DEMO_STATUS } from "../constant/demoRequests";

export function UpdateDemoRequestDialog({
  request,
  onClose,
  onJoined,
}: {
  request: DemoRequest;
  onClose: () => void;
  onJoined: () => void;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<DemoRequestStatus>(request.status === "new" ? "called" : request.status);
  const [note, setNote] = useState(request.note ?? "");
  const update = useUpdateDemoRequestApi();
  const joinsNow = status === "joined" && request.status !== "joined";

  function handleSave() {
    update.mutate(
      { id: request._id, status, note },
      {
        onSuccess: () => {
          toast.success(t("Request updated."));
          if (joinsNow) onJoined();
          else onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{request.agencyName}</DialogTitle>
          <DialogDescription>
            {request.name} · {request.phone}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium" id="demo-outcome">
              {t("What happened?")}
            </p>
            <RadioGroup
              aria-labelledby="demo-outcome"
              value={status}
              onValueChange={(value) => setStatus(value as DemoRequestStatus)}
            >
              {DEMO_OUTCOMES.map((outcome) => (
                <Label
                  key={outcome}
                  htmlFor={`demo-${outcome}`}
                  className="flex min-h-11 items-center gap-3 rounded-lg border px-3 font-normal has-data-checked:border-primary has-data-checked:bg-accent"
                >
                  <RadioGroupItem id={`demo-${outcome}`} value={outcome} />
                  {t(DEMO_STATUS[outcome].label)}
                </Label>
              ))}
            </RadioGroup>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-note">{t("Note")}</Label>
            <Textarea
              id="demo-note"
              maxLength={500}
              value={note}
              placeholder={t("For example, when to call again")}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {joinsNow && (
            <p className="rounded-lg bg-good-bg p-3 text-sm text-good">
              {t("Next you register the agency. The names are filled in for you.")}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={update.isPending}>
            {joinsNow ? t("Save and register agency") : t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
