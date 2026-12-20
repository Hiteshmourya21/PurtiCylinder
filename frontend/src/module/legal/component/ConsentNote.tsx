"use client";

import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { User } from "@/types";
import { formatDate } from "@/utils/format";

/** On the account page, beside the delete card that takes the agreement back. */
export function ConsentNote({ user }: { user: User | null | undefined }) {
  const { t } = useTranslation();
  if (!user?.legalConsent) return null;
  return (
    <p className="text-center text-sm text-muted-foreground">
      {t("You agreed to the terms and privacy policy on {{date}}. To take that back, delete your account.", {
        date: formatDate(user.legalConsent.acceptedAt),
      })}
    </p>
  );
}
