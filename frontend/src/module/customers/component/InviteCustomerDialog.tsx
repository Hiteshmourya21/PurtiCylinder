"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useMeApiSelf, useSetCustomerPasswordApi } from "@/hooks/api/users/useUsersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { generateSimplePassword } from "@/utils/generatePassword";
import { inviteMessage, whatsAppNumber } from "@/utils/whatsapp";
import type { User } from "@/types";

// Two steps, because the app can only open WhatsApp from a real tap on a link:
// first the password is saved, then the message is there to send. Only the
// owner can do this, and only for a customer WhatsApp can reach.
export function InviteCustomerDialog({ customer, compact }: { customer: User; compact?: boolean }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState<string | null>(null);
  const { data: me } = useMeApiSelf();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const save = useSetCustomerPasswordApi();
  const { _id: id, name, phone, legalConsent } = customer;

  if (me?.role !== "admin" || customer.deletedAt || !customer.isActive || !phone || !whatsAppNumber(phone)) return null;

  const makePassword = () => {
    const next = generateSimplePassword();
    save.mutate({ id, password: next }, { onSuccess: () => setPassword(next) });
  };
  const message =
    password &&
    inviteMessage(t, {
      name,
      phone,
      password,
      signInUrl: `${window.location.origin}/user/login`,
      agencyName: agencyConfig?.agency.name,
    });

  return (
    <Dialog onOpenChange={() => setPassword(null)}>
      <DialogTrigger asChild>
        {compact ? (
          <button type="button" className="text-sm text-link hover:underline">
            {t("Invite")}
          </button>
        ) : (
          <Button variant="outline">
            <UserPlus className="mr-1 h-4 w-4" /> {t(legalConsent ? "Send a new password" : "Invite")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-6">
            {legalConsent ? t("Send a new password") : t("Invite {{name}} to order online", { name })}
          </DialogTitle>
        </DialogHeader>
        {message ? (
          <div className="space-y-3">
            <p className="text-sm">{t("The password is ready. Send it now: it is not shown again.")}</p>
            <p className="whitespace-pre-wrap break-words rounded-lg bg-muted p-3 text-sm">{message}</p>
            <WhatsAppButton className="w-full" variant="default" phone={phone} message={message} label="Send on WhatsApp" />
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm">
              {t("We make a password and write a WhatsApp message with the sign-in link. You press Send.")}
            </p>
            {legalConsent && (
              <p className="text-sm text-destructive">
                {t("{{name}} already uses the app. Their old password stops working.", { name })}
              </p>
            )}
            <Button className="w-full" disabled={save.isPending} onClick={makePassword}>
              {t("Make the password")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
