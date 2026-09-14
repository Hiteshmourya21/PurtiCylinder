"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliverySelfApi, useDeliveryUpdateSelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryChangePasswordApi } from "@/hooks/api/users/useDeliveryChangePasswordApi";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";

export function DeliveryAccountForm() {
  const { t } = useTranslation();
  const { data: self, isLoading } = useDeliverySelfApi();
  const updateSelf = useDeliveryUpdateSelfApi();
  const changePassword = useDeliveryChangePasswordApi();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    if (self) {
      setName(self.name);
      setPhone(self.phone ?? "");
      setAddress(self.address ?? "");
    }
  }, [self]);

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
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Email address")}</Label>
            <Input value={self?.email ?? ""} disabled />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">{t("Phone")}</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">{t("Address")}</Label>
            <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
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
    </div>
  );
}
