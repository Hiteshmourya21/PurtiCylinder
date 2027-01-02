"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { TutorialList } from "@/components/TutorialList";
import { AboutAndHelp } from "@/components/AboutAndHelp";
import { PageHeader } from "@/components/PageHeader";
import { useChangePasswordApi } from "@/hooks/api/users/useChangePasswordApi";
import { TUTORIALS, type Tutorial } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { AdminDeleteAccount } from "@/module/accountDeletion/component/AdminDeleteAccount";
import { AdminDownloadMyData } from "@/module/myData/component/DownloadMyData";
import { ConsentNote } from "@/module/legal/component/ConsentNote";
import { useAppSelector } from "@/redux/hooks";

// The signed-in person's own login. Owner and managers.
export function AdminAccountPage() {
  const { t } = useTranslation();
  const user = useAppSelector((state) => state.adminUser.user);
  const changePassword = useChangePasswordApi();
  const tutorials: Tutorial[] = Object.values(TUTORIALS.admin);

  return (
    <div className="space-y-6">
      <PageHeader title={t("My account")} description={t("Your own login.")} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{user?.name}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p className="break-words">{user?.email}</p>
          {user?.phone && <p>{user.phone}</p>}
        </CardContent>
      </Card>
      <ChangePasswordForm onSubmit={changePassword.mutate} isPending={changePassword.isPending} />
      <AdminDownloadMyData />
      <AdminDeleteAccount />
      <ConsentNote user={user} />
      <TutorialList tutorials={tutorials.filter(({ ownerOnly }) => !ownerOnly || user?.role === "admin")} />
      <AboutAndHelp />
    </div>
  );
}
