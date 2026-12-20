"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreatePlatformAgencyApi } from "@/hooks/api/platform/usePlatformAgenciesApi";

export function CreateAgencyDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <RegisterAgencyDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button>
          <Plus className="mr-1 h-4 w-4" /> {t("Register Agency")}
        </Button>
      }
    />
  );
}

// Opened from a demo request too, with the names already filled in.
export function RegisterAgencyDialog({
  open,
  onOpenChange,
  trigger,
  initialAgencyName = "",
  initialAdminName = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactNode;
  initialAgencyName?: string;
  initialAdminName?: string;
}) {
  const { t } = useTranslation();
  const [agencyName, setAgencyName] = useState(initialAgencyName);
  const [adminName, setAdminName] = useState(initialAdminName);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const createAgency = useCreatePlatformAgencyApi();

  function reset() {
    setAgencyName(initialAgencyName);
    setAdminName(initialAdminName);
    setAdminEmail("");
    setAdminPassword("");
  }

  function handleSubmit() {
    if (!agencyName.trim() || !adminName.trim() || !adminEmail.trim() || adminPassword.length < 6) {
      toast.error(t("Fill in every field — the admin password must be at least 6 characters."));
      return;
    }
    createAgency.mutate(
      { agencyName, adminName, adminEmail, adminPassword },
      {
        onSuccess: () => {
          toast.success(t("Agency created."));
          reset();
          onOpenChange(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Register a new agency")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="agency-name">{t("Agency Name")}</Label>
            <Input id="agency-name" value={agencyName} onChange={(e) => setAgencyName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-name">{t("Admin Name")}</Label>
            <Input id="admin-name" value={adminName} onChange={(e) => setAdminName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">{t("Admin Email")}</Label>
            <Input id="admin-email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">{t("Admin Password")}</Label>
            <Input
              id="admin-password"
              type="password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={createAgency.isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
