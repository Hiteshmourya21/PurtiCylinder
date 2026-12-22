"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { User as UserIcon } from "lucide-react";
import { LegalLinks } from "@/components/LegalLinks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ORDER_AGAIN_PATH } from "@/constant/orderLink";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserLoginApi } from "@/hooks/api/auth/useUserLoginApi";
import { userTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { customerLoginSchema, loginField, type CustomerLoginFormValues } from "../util/loginSchema";
import { PortalSwitchLinks } from "./PortalSwitchLinks";

/** `toOrder`: they came from the order link, so take them there. */
export function UserLoginForm({ toOrder }: { toOrder: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const loginMutation = useUserLoginApi();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CustomerLoginFormValues>({ resolver: zodResolver(customerLoginSchema) });

  const onSubmit = handleSubmit(({ login, password }) => {
    loginMutation.mutate(
      { ...loginField(login), password, platform: currentPlatform() },
      {
        onSuccess: (data) => {
          if (data.user.role !== "consumer") {
            setError("login", { message: "This login is for customers only." });
            return;
          }
          userTokenStorage.save(data.accessToken, data.refreshToken);
          notifyNative({ type: "AUTH_STATE", userId: data.user._id, role: data.user.role, agencyId: data.user.agency });
          router.push(toOrder ? ORDER_AGAIN_PATH : "/user/dashboard");
        },
      },
    );
  });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserIcon className="h-5 w-5 text-primary" /> {t("Customer Login")}
        </CardTitle>
        <CardDescription>{t("Log in to place orders and track deliveries")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login">{t("Phone number or email")}</Label>
            <Input id="login" autoComplete="username" autoCapitalize="none" {...register("login")} />
            {errors.login && <p className="text-sm text-destructive">{t(errors.login.message ?? "")}</p>}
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
        <PortalSwitchLinks current="user" />
        <LegalLinks className="mt-4" />
      </CardContent>
    </Card>
  );
}
