"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUtilityLoginApi } from "@/hooks/api/auth/useUtilityLoginApi";
import { utilityTokenStorage } from "@/utils/api/tokenStorage";
import { loginSchema, type LoginFormValues } from "../util/loginSchema";

export function UtilityLoginForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const loginMutation = useUtilityLoginApi();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) => {
    loginMutation.mutate(values, {
      onSuccess: (data) => {
        if (data.user.role !== "platform_admin") {
          setError("email", { message: "This login is for platform staff only." });
          return;
        }
        utilityTokenStorage.save(data.accessToken, data.refreshToken);
        router.push("/utility/dashboard");
      },
    });
  });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" /> {t("Platform Staff Login")}
        </CardTitle>
        <CardDescription>{t("For CylinderKhata platform operators only")}</CardDescription>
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
      </CardContent>
    </Card>
  );
}
