"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Eye, EyeOff, Wand2 } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreateUserApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { generatePassword } from "@/utils/generatePassword";
import { createManagerSchema, type CreateManagerFormValues } from "../util/createManagerSchema";
import { ManagerPermissionsChecklist } from "./ManagerPermissionsChecklist";
import type { ManagerPermissions } from "@/types";

// Warehouse-manager role (2026-09-21) — a dedicated dialog rather than
// extending CreateTenantUserDialog, since the field set is meaningfully
// different (a warehouse picker + a 13-row permission checklist instead of
// address/location). See superpower/ for the full feature writeup.
export function CreateManagerDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [permissions, setPermissions] = useState<ManagerPermissions>({});
  const [warehouseId, setWarehouseId] = useState("");
  const createUser = useCreateUserApi("manager");
  const { data: warehouses } = useWarehousesListApi();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateManagerFormValues>({ resolver: zodResolver(createManagerSchema) });

  function handleGeneratePassword() {
    setValue("password", generatePassword(), { shouldValidate: true });
    setShowPassword(true);
  }

  const onSubmit = handleSubmit((values) => {
    if (!warehouseId) {
      toast.error(t("Select a warehouse."));
      return;
    }
    createUser.mutate(
      { ...values, role: "manager", warehouseId, managerPermissions: permissions },
      {
        onSuccess: () => {
          toast.success(t("Manager created."));
          reset();
          setPermissions({});
          setWarehouseId("");
          setShowPassword(false);
          setOpen(false);
        },
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-1 h-4 w-4" /> {t("Add Manager")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Add Warehouse Manager")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="manager-name">{t("Name")}</Label>
            <Input id="manager-name" {...register("name")} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manager-email">{t("Email address")}</Label>
            <Input id="manager-email" type="email" {...register("email")} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manager-password">{t("Password")}</Label>
            <div className="flex gap-1.5">
              <Input id="manager-password" type={showPassword ? "text" : "password"} {...register("password")} />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={t("Show password")}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button type="button" variant="outline" size="icon" title={t("Generate password")} onClick={handleGeneratePassword}>
                <Wand2 className="h-4 w-4" />
              </Button>
            </div>
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manager-phone">{t("Phone")}</Label>
            <Input id="manager-phone" {...register("phone")} />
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
            <p className="text-xs text-muted-foreground">
              {t("Most plans allow one manager per warehouse — ask your platform administrator to raise this if needed.")}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Permissions")}</Label>
            <ManagerPermissionsChecklist value={permissions} onChange={setPermissions} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createUser.isPending}>
              {t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
