"use client";

import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useCreateLocationLinkApi } from "@/hooks/api/users/useCustomerLocationApi";
import { useManagerCan } from "@/hooks/utilities/useManagerCan";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { locationRequestMessage, whatsAppNumber } from "@/utils/whatsapp";
import type { User } from "@/types";

/** Asks the customer for their place over WhatsApp. They need no login. */
export function AskLocationDialog({ customer }: { customer: User }) {
  const { t } = useTranslation();
  const can = useManagerCan();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const link = useCreateLocationLinkApi();
  const { _id: customerId, name, phone } = customer;

  if (!can("updateCustomerLocation") || !whatsAppNumber(phone)) return null;

  const message =
    link.data &&
    locationRequestMessage(t, {
      name,
      // After the #, so the browser never sends it to the web server.
      link: `${window.location.origin}/share-location#${link.data.token}`,
      agencyName: agencyConfig?.agency.name,
    });

  return (
    <Dialog onOpenChange={(open) => open && link.mutate({ customerId })}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full sm:w-auto">
          <MapPin className="mr-1 h-4 w-4" /> {t("Ask the customer on WhatsApp")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-6">{t("Ask {{name}} for their location", { name })}</DialogTitle>
          <DialogDescription>
            {t("They open the link and press one button. No login is needed. The link works once, for 3 days.")}
          </DialogDescription>
        </DialogHeader>
        {link.isError ? (
          <Button variant="outline" onClick={() => link.mutate({ customerId })}>
            {t("Try again")}
          </Button>
        ) : message ? (
          <div className="min-w-0 space-y-3">
            <p className="max-h-48 overflow-y-auto rounded-lg bg-muted p-3 text-sm break-words whitespace-pre-wrap">
              {message}
            </p>
            <WhatsAppButton className="w-full" variant="default" phone={phone} message={message} label="Send on WhatsApp" />
          </div>
        ) : (
          <Skeleton className="h-40 w-full" />
        )}
      </DialogContent>
    </Dialog>
  );
}
