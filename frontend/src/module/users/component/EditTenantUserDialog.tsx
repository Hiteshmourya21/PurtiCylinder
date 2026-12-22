"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { ManagerPermissionsChecklist } from "./ManagerPermissionsChecklist";
import type { ManagerPermissions, User } from "@/types";

// Warehouse-manager profile/permissions editor. Consumer/delivery-agent
// profile editing already has its own surface (ProfileEditForm.tsx, on
// their respective detail pages) — a manager doesn't have a detail page
// yet, so this stays dialog-based, opened from ManagersTable.
//
// Local state is seeded once from `user` at mount, not re-synced via
// effect — the caller (ManagersTable) renders this keyed by `user._id`, so
// switching which manager is being edited remounts the dialog fresh rather
// than needing a setState-in-effect re-sync.
export function EditTenantUserDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [warehouseId, setWarehouseId] = useState(user.warehouse ?? "");
  const [permissions, setPermissions] = useState<ManagerPermissions>(user.managerPermissions ?? {});

  const { data: warehouses } = useWarehousesListApi();
  const updateUser = useUpdateUserApi("manager");

  function handleSave() {
    updateUser.mutate(
      { id: user._id, name, phone, warehouseId, managerPermissions: permissions },
      { onSuccess: () => { toast.success(t("Saved.")); onOpenChange(false); } },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Edit {{name}}", { name: user.name })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-manager-name">{t("Name")}</Label>
            <Input id="edit-manager-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-manager-phone">{t("Phone")}</Label>
            <Input id="edit-manager-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Warehouse")}</Label>
            <Select value={warehouseId} onValueChange={setWarehouseId}>
              <SelectTrigger aria-label={t("Warehouse")} className="w-full">
                <SelectValue placeholder={t("Select a warehouse")} />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w._id} value={w._id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Permissions")}</Label>
            <ManagerPermissionsChecklist value={permissions} onChange={setPermissions} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={updateUser.isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
