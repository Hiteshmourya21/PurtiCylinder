"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AskLocationDialog } from "@/module/customers/component/AskLocationDialog";
import { LocationPickerMap } from "@/components/LocationPickerMap";
import { GSTIN_PATTERN, GST_STATES } from "@/constant/gst";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import { isPendingManagerAction } from "@/utils/format";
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
  showGst = false,
}: {
  user: User;
  role: "consumer" | "delivery_agent";
  showLocation?: boolean;
  // The agency issues tax invoices, so a business customer needs their GSTIN on them.
  showGst?: boolean;
}) {
  const { t } = useTranslation();
  const updateUser = useUpdateUserApi(role);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [area, setArea] = useState(user.area ?? "");
  // Only what was picked here. The customer or the agent may set a new place
  // meanwhile, and saving a name must not put the old one back.
  const [pickedLocation, setPickedLocation] = useState<GeoPoint | null>(null);
  const [locationLocked, setLocationLocked] = useState(user.locationLocked ?? false);

  const [gstin, setGstin] = useState(user.gstin ?? "");
  const [gstStateCode, setGstStateCode] = useState(user.gstStateCode ?? "");

  function handleSave() {
    if (showGst && gstin && !GSTIN_PATTERN.test(gstin)) {
      toast.error(t("Check the GST number. It has 15 letters and digits."));
      return;
    }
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
        ...(showLocation ? { area: area.trim(), locationLocked } : {}),
        ...(showGst ? { gstin: gstin || null, gstStateCode: gstStateCode || null } : {}),
        ...(showLocation && pickedLocation ? { location: pickedLocation } : {}),
      },
      {
        onSuccess: (result) => {
          setPickedLocation(null);
          toast.success(isPendingManagerAction(result) ? t("Submitted for admin approval.") : t("Profile updated."));
        },
      },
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
            <Label htmlFor="profile-area">{t("Area (Delivery Pro)")}</Label>
            <Input
              id="profile-area"
              placeholder={t("e.g. Sector 12")}
              value={area}
              onChange={(e) => setArea(e.target.value)}
            />
          </div>
        )}
        {showLocation && (
          <div className="space-y-1.5">
            <Label>{t("Delivery location (Delivery Pro)")}</Label>
            <LocationPickerMap canPaste value={pickedLocation ?? user.location ?? null} onChange={setPickedLocation} />
            <AskLocationDialog customer={user} />
          </div>
        )}
        {showLocation && (
          <div className="flex items-center justify-between gap-3 rounded-md border p-3">
            <div>
              <Label htmlFor="profile-location-locked">{t("Lock delivery location")}</Label>
              <p className="text-xs text-muted-foreground">
                {t("When on, the customer can't change their own saved location — only an admin or a permitted manager can.")}
              </p>
            </div>
            <Switch id="profile-location-locked" checked={locationLocked} onCheckedChange={setLocationLocked} />
          </div>
        )}
        {showGst && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-gstin">{t("Customer's GST number (optional)")}</Label>
              <Input
                id="profile-gstin"
                value={gstin}
                maxLength={15}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setGstin(e.target.value.toUpperCase().trim())}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-gst-state">{t("State where cylinders are delivered")}</Label>
              <Select value={gstStateCode || "same"} onValueChange={(v) => setGstStateCode(v === "same" ? "" : v)}>
                <SelectTrigger id="profile-gst-state" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="same">{t("Same state as the agency")}</SelectItem>
                  {/* An object with keys like "10" would put those first. */}
                  {Object.keys(GST_STATES)
                    .sort()
                    .map((code) => (
                      <SelectItem key={code} value={code}>
                        {code} {t(GST_STATES[code])}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        <Button onClick={handleSave} disabled={updateUser.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
