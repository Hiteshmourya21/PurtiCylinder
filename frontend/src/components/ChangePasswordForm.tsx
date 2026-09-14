"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";

interface ChangePasswordFormProps {
  // Each portal passes its own mutation's `.mutate` — errors already toast
  // automatically via useApiMutation, so this only needs to handle success.
  onSubmit: (
    payload: { currentPassword: string; newPassword: string },
    callbacks: { onSuccess: () => void },
  ) => void;
  isPending: boolean;
}

export function ChangePasswordForm({ onSubmit, isPending }: ChangePasswordFormProps) {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function handleSubmit() {
    if (newPassword.length < 6) {
      toast.error(t("New password must be at least 6 characters."));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("New password and confirmation do not match."));
      return;
    }
    onSubmit(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast.success(t("Password changed."));
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Change Password")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="current-password">{t("Current Password")}</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">{t("New Password")}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">{t("Confirm New Password")}</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button
          onClick={handleSubmit}
          disabled={isPending || !currentPassword || !newPassword || !confirmPassword}
        >
          {t("Change Password")}
        </Button>
      </CardContent>
    </Card>
  );
}
