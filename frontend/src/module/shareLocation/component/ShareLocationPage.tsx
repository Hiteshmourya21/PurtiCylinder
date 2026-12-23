"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, Link2Off, LocateFixed, MapPin } from "lucide-react";
import { Brand } from "@/components/Brand";
import { LoadError } from "@/components/LoadError";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOpenLocationLinkApi, useSaveLocationLinkApi } from "@/hooks/api/users/useCustomerLocationApi";
import { useExactLocation } from "@/hooks/utilities/useExactLocation";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
/** Undefined on the server, where the part after # is unknown. */
const useToken = () =>
  useSyncExternalStore<string | undefined>(
    subscribe,
    () => window.location.hash.slice(1),
    () => undefined,
  );

/** Opened by a customer from the agency's WhatsApp message, without signing in. */
export function ShareLocationPage() {
  const { t } = useTranslation();
  const token = useToken();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="dark flex h-14 items-center justify-between gap-3 bg-sidebar px-4 text-foreground">
        <Brand name="CylinderKhata" />
        <LanguageToggle />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 p-5 text-center">
        {token === undefined ? null : token ? (
          <Request token={token} />
        ) : (
          <Message icon={<Link2Off />} title={t("This link does not work")}>
            {t("Open it from the WhatsApp message again, or ask your gas agency for a new one.")}
          </Message>
        )}
      </main>
    </div>
  );
}

function Request({ token }: { token: string }) {
  const { t, tError } = useTranslation();
  const request = useOpenLocationLinkApi(token);
  const save = useSaveLocationLinkApi();
  const { locate, isLocating, error } = useExactLocation();

  if (save.isSuccess) {
    return (
      <Message icon={<CircleCheck className="text-good" />} title={t("Location sent")}>
        {t("Thank you. You can close this page.")}
      </Message>
    );
  }
  if (request.isError && request.error.statusCode && request.error.statusCode < 500) {
    return (
      <Message icon={<Link2Off />} title={t("This link does not work")}>
        {tError(request.error)}
      </Message>
    );
  }
  if (request.isError) return <LoadError onRetry={request.refetch} />;
  if (!request.data) return <Skeleton className="h-72 w-full" />;

  const { agencyName } = request.data;
  const busy = isLocating || save.isPending;
  return (
    <>
      <Message icon={<MapPin className="text-primary" />} title={t("Send your delivery location")}>
        {t("{{agency}} asks for it, so that the delivery agent finds you easily.", { agency: agencyName })}
      </Message>
      <p className="font-medium">{t("Press the button when you are at the place where the cylinder should come.")}</p>
      <div className="space-y-3">
        <Button
          className="h-14 w-full text-base"
          disabled={busy}
          onClick={() => locate((point) => save.mutate({ token, ...point }))}
        >
          <LocateFixed className="mr-1 h-5 w-5" /> {busy ? t("Finding this place...") : t("Send this location")}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {t("Only your gas agency and its delivery agents see it. We take it once, and do not follow you.")}{" "}
        <Link href="/privacy" className="underline">
          {t("Privacy Policy")}
        </Link>
      </p>
    </>
  );
}

function Message({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div role="status" className="space-y-3 text-muted-foreground *:[svg]:mx-auto *:[svg]:h-14 *:[svg]:w-14 *:[svg]:stroke-[1.5]">
      {icon}
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <p>{children}</p>
    </div>
  );
}
