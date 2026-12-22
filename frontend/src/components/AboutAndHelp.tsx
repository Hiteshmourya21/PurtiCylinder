"use client";

import { useSyncExternalStore } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LegalLinks } from "@/components/LegalLinks";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { LEGAL, SUPPORT_WHATSAPP } from "@/constant/legal";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { appVersion, isInNativeShell } from "@/utils/nativeBridge";
import { whatsAppNumber } from "@/utils/whatsapp";

const noUpdates = () => () => {};

/** `isCustomer`: most of their questions are for the agency, not for us. */
export function AboutAndHelp({ isCustomer = false }: { isCustomer?: boolean }) {
  const { t } = useTranslation();
  const isInApp = useSyncExternalStore(noUpdates, isInNativeShell, () => false);
  const version = useSyncExternalStore(noUpdates, appVersion, () => null);

  const message = [
    t("Hello, I need help with CylinderKhata."),
    isInApp && (version ? t("App version {{version}}", { version }) : t("Older app version")),
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("About and help")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {isCustomer && <p>{t("For your orders, deliveries and udhar, please contact your gas agency.")}</p>}
        <p className="text-muted-foreground">{t("Something in the app doesn't work, or you have a question? Write to us.")}</p>
        {whatsAppNumber(SUPPORT_WHATSAPP) ? (
          <WhatsAppButton phone={SUPPORT_WHATSAPP} message={message} label="Contact support" />
        ) : (
          <Button asChild variant="outline">
            <a href={`mailto:${LEGAL.email}?subject=CylinderKhata&body=${encodeURIComponent(message)}`}>
              <Mail className="mr-1 h-4 w-4" /> {t("Contact support")}
            </a>
          </Button>
        )}
        <LegalLinks />
        {isInApp && (
          <p className="text-center text-xs text-muted-foreground">
            CylinderKhata · {version ? t("App version {{version}}", { version }) : t("Older app version")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
