"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { DeletionState } from "@/types";
import { formatDate } from "@/utils/format";
import { BlockerList } from "./BlockerList";

interface DeleteAccountCardProps {
  // Each portal passes its own queries and mutations.
  state: DeletionState | undefined;
  isError: boolean;
  isPending: boolean;
  onDelete: (payload: { password: string }, callbacks: { onSuccess: (state: DeletionState) => void }) => void;
  onCancel: () => void;
  /** The account is gone: sign this device out. */
  onDeleted: () => void;
}

export function DeleteAccountCard({ state, isError, isPending, onDelete, onCancel, onDeleted }: DeleteAccountCardProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");

  function handleOpenChange(next: boolean) {
    setOpen(next);
    setPassword("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onDelete(
      { password },
      {
        onSuccess: (result) => {
          handleOpenChange(false);
          if (result.deleted) {
            toast.success(t("Your account was deleted."));
            onDeleted();
          } else {
            toast.success(t("Your request was sent."));
          }
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Delete my account")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {isError ? (
          <p className="text-destructive">{t("Could not load this. Try again.")}</p>
        ) : !state ? (
          <Skeleton className="h-20 w-full" />
        ) : state.requestedAt ? (
          <>
            <p role="status">
              {t("You asked to delete your account on {{date}}.", { date: formatDate(state.requestedAt) })}{" "}
              {state.closesAgency
                ? t("We will contact you before we close the agency.")
                : t("It will be deleted within a day after this is settled:")}
            </p>
            {state.blockers.length > 0 && <BlockerList blockers={state.blockers} />}
            <Button variant="outline" onClick={onCancel} disabled={isPending}>
              {t("Keep my account")}
            </Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">
              {state.closesAgency
                ? t("This closes the agency for everyone in it. We contact you first.")
                : t("Your name, phone, email, address and location are removed. This can't be undone.")}{" "}
              <Link href="/delete-account" className="text-link underline">
                {t("What is deleted and what stays")}
              </Link>
            </p>
            {state.blockers.length > 0 && (
              <div className="space-y-2">
                <p>{t("These are still open. You can ask now, and it finishes after they are settled.")}</p>
                <BlockerList blockers={state.blockers} />
              </div>
            )}
            <Dialog open={open} onOpenChange={handleOpenChange}>
              <DialogTrigger asChild>
                <Button variant="outline" className="text-destructive hover:text-destructive">
                  {t("Delete my account")}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <DialogHeader>
                    <DialogTitle>{t("Delete your account?")}</DialogTitle>
                    <DialogDescription>
                      {state.closesAgency
                        ? t("This closes the agency for everyone in it. We contact you first.")
                        : state.blockers.length > 0
                          ? t("It will be deleted within a day after everything open is settled. You can cancel until then.")
                          : t("It is deleted now and you are signed out everywhere. This can't be undone.")}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-1.5">
                    <Label htmlFor="delete-password">{t("Your password")}</Label>
                    <Input
                      id="delete-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                      {t("Go back")}
                    </Button>
                    <Button type="submit" variant="destructive" disabled={!password || isPending}>
                      {t("Delete my account")}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        )}
      </CardContent>
    </Card>
  );
}
