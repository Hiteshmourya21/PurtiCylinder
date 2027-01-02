"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { TUTORIALS } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliverySelfApi, useDeliveryUpdateSelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryChangePasswordApi } from "@/hooks/api/users/useDeliveryChangePasswordApi";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { TutorialList } from "@/components/TutorialList";
import { AboutAndHelp } from "@/components/AboutAndHelp";
import { ConsentNote } from "@/module/legal/component/ConsentNote";
import { DeliveryDeleteAccount } from "@/module/accountDeletion/component/DeliveryDeleteAccount";
import { DeliveryDownloadMyData } from "@/module/myData/component/DownloadMyData";

export function DeliveryAccountForm() {
  const { t } = useTranslation();
  const { data: self, isLoading } = useDeliverySelfApi();
  const updateSelf = useDeliveryUpdateSelfApi();
  const changePassword = useDeliveryChangePasswordApi();
  // Only what the agent has typed; anything untouched shows the saved value.
  const [draft, setDraft] = useState<{ name?: string; phone?: string; address?: string }>({});
  const name = draft.name ?? self?.name ?? "";
  const phone = draft.phone ?? self?.phone ?? "";
  const address = draft.address ?? self?.address ?? "";

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Account")} description={t("Manage your profile.")} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Profile")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("Name")}</Label>
            <Input id="name" value={name} onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("Email address")}</Label>
            <Input id="email" value={self?.email ?? ""} disabled />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">{t("Phone")}</Label>
            <Input id="phone" value={phone} onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">{t("Address")}</Label>
            <Input id="address" value={address} onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))} />
          </div>
          <Button
            onClick={() =>
              updateSelf.mutate({ name, phone, address }, { onSuccess: () => toast.success(t("Profile updated.")) })
            }
            disabled={updateSelf.isPending}
          >
            {t("Save")}
          </Button>
        </CardContent>
      </Card>

      <ChangePasswordForm onSubmit={changePassword.mutate} isPending={changePassword.isPending} />
      <DeliveryDownloadMyData />
      <DeliveryDeleteAccount />
      <ConsentNote user={self} />
      <TutorialList tutorials={Object.values(TUTORIALS.delivery)} />
      <AboutAndHelp />
    </div>
  );
}
