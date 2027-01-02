"use client";

import { realEmail } from "@/utils/format";
import { useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { TUTORIALS } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi, useUserUpdateSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserChangePasswordApi } from "@/hooks/api/users/useUserChangePasswordApi";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { TutorialList } from "@/components/TutorialList";
import { AboutAndHelp } from "@/components/AboutAndHelp";
import { ConsentNote } from "@/module/legal/component/ConsentNote";
import { UserDeleteAccount } from "@/module/accountDeletion/component/UserDeleteAccount";
import { UserDownloadMyData } from "@/module/myData/component/DownloadMyData";

export function UserAccountForm() {
  const { t } = useTranslation();
  const { data: self, isLoading } = useUserSelfApi();
  const updateSelf = useUserUpdateSelfApi();
  const changePassword = useUserChangePasswordApi();
  // Only what the customer has typed; anything untouched shows the saved value.
  const [draft, setDraft] = useState<{ name?: string; phone?: string; address?: string }>({});
  const name = draft.name ?? self?.name ?? "";
  const phone = draft.phone ?? self?.phone ?? "";
  const address = draft.address ?? self?.address ?? "";

  function handleSave() {
    updateSelf.mutate(
      { name, phone, address },
      { onSuccess: () => toast.success(t("Profile updated.")) },
    );
  }

  function handleShareLocation() {
    if (!navigator.geolocation) {
      toast.error(t("Location is not available on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateSelf.mutate(
          { location: { lat: position.coords.latitude, lng: position.coords.longitude } },
          { onSuccess: () => toast.success(t("Delivery location saved.")) },
        );
      },
      () => toast.error(t("Could not get your location.")),
    );
  }

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Account")} description={t("Manage your profile and delivery address.")} />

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
            <Input id="email" value={realEmail(self?.email) ?? "—"} disabled />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">{t("Phone")}</Label>
            <Input id="phone" value={phone} onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">{t("Address")}</Label>
            <Input id="address" value={address} onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))} />
          </div>
          <Button onClick={handleSave} disabled={updateSelf.isPending}>
            {t("Save")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Delivery location")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {self?.location
              ? t("Your delivery location is saved. Update it any time from your current location.")
              : t("Share your location so delivery agents can find you.")}
          </p>
          <Button variant="outline" onClick={handleShareLocation} disabled={updateSelf.isPending}>
            <MapPin className="mr-1 h-4 w-4" /> {t("Use my current location")}
          </Button>
        </CardContent>
      </Card>

      <ChangePasswordForm onSubmit={changePassword.mutate} isPending={changePassword.isPending} />
      <UserDownloadMyData />
      <UserDeleteAccount />
      <ConsentNote user={self} />
      <TutorialList tutorials={Object.values(TUTORIALS.user)} />
      <AboutAndHelp isCustomer />
    </div>
  );
}
