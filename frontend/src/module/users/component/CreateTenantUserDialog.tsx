"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import { Plus, Eye, EyeOff, Wand2 } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreateUserApi } from "@/hooks/api/users/useUsersApi";
import { generatePassword } from "@/utils/generatePassword";
import { LocationPickerMap } from "@/components/LocationPickerMap";
import { createTenantUserSchema, type CreateTenantUserFormValues } from "../util/createTenantUserSchema";
import type { GeoPoint } from "@/types";

interface CreateTenantUserDialogProps {
  role: "consumer" | "delivery_agent";
  triggerLabel: string;
  dialogTitle: string;
  // Given together when something else opens the dialog; then it shows no button.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CreateTenantUserDialog({
  role,
  triggerLabel,
  dialogTitle,
  open: openProp,
  onOpenChange,
}: CreateTenantUserDialogProps) {
  const { t } = useTranslation();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  const [showPassword, setShowPassword] = useState(false);
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const createUser = useCreateUserApi(role);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateTenantUserFormValues>({ resolver: zodResolver(createTenantUserSchema) });

  function handleGeneratePassword() {
    setValue("password", generatePassword(), { shouldValidate: true });
    setShowPassword(true);
  }

  const onSubmit = handleSubmit((values) => {
    createUser.mutate(
      { ...values, role, ...(role === "consumer" && location ? { location } : {}) },
      {
        onSuccess: () => {
          toast.success(t("Created successfully."));
          reset();
          setShowPassword(false);
          setLocation(null);
          setOpen(false);
        },
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {openProp === undefined && (
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-1 h-4 w-4" /> {t(triggerLabel)}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(dialogTitle)}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">{t("Name")}</Label>
            <Input id="name" {...register("name")} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("Email address")}</Label>
            <Input id="email" type="email" {...register("email")} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">{t("Password")}</Label>
            <div className="flex gap-1.5">
              <Input id="password" type={showPassword ? "text" : "password"} {...register("password")} />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={t("Show password")}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={t("Generate password")}
                onClick={handleGeneratePassword}
              >
                <Wand2 className="h-4 w-4" />
              </Button>
            </div>
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">{t("Phone")}</Label>
            <Input id="phone" {...register("phone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">{t("Address")}</Label>
            <Input id="address" {...register("address")} />
          </div>
          {role === "consumer" && (
            <div className="space-y-1.5">
              <Label htmlFor="area">{t("Area (Delivery Pro)")}</Label>
              <Input id="area" placeholder={t("e.g. Sector 12")} {...register("area")} />
            </div>
          )}
          {role === "consumer" && (
            <div className="space-y-1.5">
              <Label>{t("Delivery location (Delivery Pro)")}</Label>
              <LocationPickerMap canPaste value={location} onChange={setLocation} />
            </div>
          )}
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
