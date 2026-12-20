"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCompleteDeletionApi } from "@/hooks/api/platform/useAccountDeletionsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PlatformDeletionRequest } from "@/types";

// Closing an agency can't be undone, so its name has to be typed.
export function CompleteDeletionDialog({ request }: { request: PlatformDeletionRequest }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [typedName, setTypedName] = useState("");
  const complete = useCompleteDeletionApi(request._id);
  const { closesAgency, agency, user } = request;
  const isConfirmed = !closesAgency || typedName.trim() === agency.name.trim();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    setTypedName("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isConfirmed) return;
    complete.mutate(undefined, {
      onSuccess: ({ erased }) => {
        toast.success(t("Accounts deleted: {{count}}", { count: erased }));
        handleOpenChange(false);
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="text-destructive hover:text-destructive">
          {closesAgency ? t("Close agency") : t("Delete now")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {closesAgency
                ? t("Close {{name}}?", { name: agency.name })
                : t("Delete {{name}}'s personal data?", { name: user.name })}
            </DialogTitle>
            <DialogDescription>
              {closesAgency
                ? t("Call the owner first. This signs everyone out and deletes the personal data of every person in the agency. It can't be undone.")
                : t("Something is still open with the agency. They will no longer have this person's phone or address. This can't be undone.")}
            </DialogDescription>
          </DialogHeader>
          {closesAgency && (
            <div className="space-y-1.5">
              <Label htmlFor="agency-name" className="leading-snug">{t("Type the agency's name to confirm: {{name}}", { name: agency.name })}</Label>
              <Input
                id="agency-name"
                autoComplete="off"
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {t("Go back")}
            </Button>
            <Button type="submit" variant="destructive" disabled={!isConfirmed || complete.isPending}>
              {closesAgency ? t("Close agency and delete") : t("Delete now")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
