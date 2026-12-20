"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useDeletePersonApi, usePersonDeletionApi } from "@/hooks/api/accountDeletion/useAccountDeletionApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector } from "@/redux/hooks";
import type { User } from "@/types";
import { formatDate } from "@/utils/format";
import { BlockerList } from "./BlockerList";

function usePersonDeletion(user: User) {
  const isOwnerView = useAppSelector((state) => state.adminUser.user?.role === "admin");
  const enabled = isOwnerView && !user.deletedAt;
  const { data } = usePersonDeletionApi(user._id, enabled);
  return enabled ? data : undefined;
}

/** At the top of a person's page: their data is gone, or they asked for that. */
export function DeletionNotice({ user }: { user: User }) {
  const { t } = useTranslation();
  const state = usePersonDeletion(user);

  if (user.deletedAt) {
    return (
      <p className="rounded-xl border bg-muted p-3 text-sm">
        {t("This account was deleted on {{date}}. Its orders and khata are kept.", { date: formatDate(user.deletedAt) })}
      </p>
    );
  }
  if (!state?.requestedAt) return null;
  return (
    <div className="space-y-2 rounded-xl border border-warn/30 bg-warn-bg p-3 text-sm">
      <p>
        {t("{{name}} asked to delete their account. It finishes by itself after this is settled:", { name: user.name })}
      </p>
      <BlockerList blockers={state.blockers} />
    </div>
  );
}

/** For someone who asked the agency instead of doing it in the app. Owner only. */
export function DeletePersonCard({ user }: { user: User }) {
  const { t } = useTranslation();
  const state = usePersonDeletion(user);
  const remove = useDeletePersonApi(user._id);
  if (!state) return null;

  const isBlocked = state.blockers.length > 0;
  const confirm = (force: boolean) => (close: () => void) =>
    remove.mutate(
      { force },
      {
        onSuccess: (result) => {
          toast.success(result.deleted ? t("Account deleted.") : t("It will be deleted after everything is settled."));
          close();
        },
      },
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Delete personal data")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          {t("Use this when {{name}} asks you to. Name, phone, email, address and location are removed. Orders and khata stay.", {
            name: user.name,
          })}
        </p>
        {isBlocked && (
          <div className="space-y-2">
            <p>{t("Still open:")}</p>
            <BlockerList blockers={state.blockers} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {isBlocked && !state.requestedAt && (
            <Button variant="outline" disabled={remove.isPending} onClick={() => confirm(false)(() => {})}>
              {t("Delete after it is settled")}
            </Button>
          )}
          <ConfirmDialog
            trigger={
              <Button variant="outline" className="text-destructive hover:text-destructive">
                {isBlocked ? t("Delete now anyway") : t("Delete personal data")}
              </Button>
            }
            title={t("Delete {{name}}'s personal data?", { name: user.name })}
            description={
              isBlocked
                ? t("You will no longer have their phone or address to settle what is open. This can't be undone.")
                : t("They are signed out and can't sign in again. This can't be undone.")
            }
            confirmLabel={t("Delete now")}
            isPending={remove.isPending}
            onConfirm={confirm(isBlocked)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
