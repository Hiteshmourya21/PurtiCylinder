"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocationPickerMap } from "@/components/LocationPickerMap";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import type { GeoPoint, User } from "@/types";

// The admin-side counterpart to CreateTenantUserDialog's create-time fields
// — name/phone/address (both roles) and delivery location (consumer only,
// Delivery Pro) were previously only settable at creation or by the
// customer themselves; this was the one gap flagged when Delivery Pro
// shipped (no "edit an existing customer/agent" admin UI existed at all).
export function ProfileEditForm({
  user,
  role,
  showLocation = false,
}: {
  user: User;
  role: "consumer" | "delivery_agent";
  showLocation?: boolean;
}) {
  const { t } = useTranslation();
  const updateUser = useUpdateUserApi(role);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [location, setLocation] = useState<GeoPoint | null>(user.location ?? null);

  function handleSave() {
    if (!name.trim()) {
      toast.error(t("Name is required."));
      return;
    }
    updateUser.mutate(
      {
        id: user._id,
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(showLocation && location ? { location } : {}),
      },
      { onSuccess: () => toast.success(t("Profile updated.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Edit Profile")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">{t("Name")}</Label>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-phone">{t("Phone")}</Label>
            <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profile-address">{t("Address")}</Label>
          <Input id="profile-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        {showLocation && (
          <div className="space-y-1.5">
            <Label>{t("Delivery location (Delivery Pro)")}</Label>
            <LocationPickerMap value={location} onChange={setLocation} />
          </div>
        )}
        <Button onClick={handleSave} disabled={updateUser.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
