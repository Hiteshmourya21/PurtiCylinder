"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useLoginApi } from "@/hooks/api/auth/useLoginApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { loginSchema, type LoginFormValues } from "../util/loginSchema";
import { PortalSwitchLinks } from "./PortalSwitchLinks";

export function LoginForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const loginMutation = useLoginApi();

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
          if (data.user.role !== "admin" && data.user.role !== "manager") {
            setError("email", { message: "This login is for agency admins and managers only." });
            return;
          }
          adminTokenStorage.save(data.accessToken, data.refreshToken);
          notifyNative({ type: "AUTH_STATE", userId: data.user._id, role: data.user.role, agencyId: data.user.agency });
          // A manager has no use for the KPI/chart-heavy dashboard (no
          // interest in analytics, per the role's own design) — land them
          // on the operational Action Center instead.
          router.push(data.user.role === "manager" ? "/admin/actions" : "/admin/dashboard");
        },
      },
    );
  });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" /> {t("Agency Admin Login")}
        </CardTitle>
        <CardDescription>{t("For agency admins and warehouse managers")}</CardDescription>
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
        <PortalSwitchLinks current="admin" />
      </CardContent>
    </Card>
  );
}
