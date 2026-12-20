"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Truck } from "lucide-react";
import { LegalLinks } from "@/components/LegalLinks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryLoginApi } from "@/hooks/api/auth/useDeliveryLoginApi";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { loginSchema, type LoginFormValues } from "../util/loginSchema";
import { PortalSwitchLinks } from "./PortalSwitchLinks";

export function DeliveryLoginForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const loginMutation = useDeliveryLoginApi();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) => {
    loginMutation.mutate(
      { ...values, platform: currentPlatform() },
      {
        onSuccess: (data) => {
          if (data.user.role !== "delivery_agent") {
            setError("email", { message: "This login is for delivery agents only." });
            return;
          }
          deliveryTokenStorage.save(data.accessToken, data.refreshToken);
          notifyNative({ type: "AUTH_STATE", userId: data.user._id, role: data.user.role, agencyId: data.user.agency });
          router.push("/delivery/orders");
        },
      },
    );
  });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-primary" /> {t("Delivery Agent Login")}
        </CardTitle>
        <CardDescription>{t("Log in to your delivery account")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">{t("Email address")}</Label>
            <Input id="email" type="email" autoComplete="email" {...register("email")} />
            {errors.email && <p className="text-sm text-destructive">{t(errors.email.message ?? "")}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t("Password")}</Label>
            <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
            {errors.password && <p className="text-sm text-destructive">{t(errors.password.message ?? "")}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
            {t("Log in")}
          </Button>
        </form>
        <PortalSwitchLinks current="delivery" />
        <LegalLinks className="mt-4" />
      </CardContent>
    </Card>
  );
}
