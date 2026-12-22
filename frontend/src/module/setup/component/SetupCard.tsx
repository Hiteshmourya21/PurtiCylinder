"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { SETUP_STEPS, useSetupProgress } from "../hooks/useSetupProgress";

const storageKey = (agencyId: string) => `ck-setup-closed-${agencyId}`;

/** For a new agency, until it can deliver its first order. Closing it is remembered on this device. */
export function SetupCard({ agencyId }: { agencyId: string }) {
  const [isClosed, setIsClosed] = useState(() => window.localStorage.getItem(storageKey(agencyId)) !== null);

  if (isClosed) return null;
  return (
    <OpenSetupCard
      agencyId={agencyId}
      onClose={() => {
        window.localStorage.setItem(storageKey(agencyId), "1");
        setIsClosed(true);
      }}
    />
  );
}

function OpenSetupCard({ agencyId, onClose }: { agencyId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data } = useSetupProgress();
  // Without a UPI ID the agency can work, so that step alone doesn't keep the card open.
  const isReady = !!data && data.isDone.prices && data.isDone.stock && data.isDone.agent;

  // Set up long ago: don't ask the server about it again on the next visit.
  useEffect(() => {
    if (isReady) window.localStorage.setItem(storageKey(agencyId), "1");
  }, [isReady, agencyId]);

  if (!data || isReady) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Set up your agency")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">{t("Four short steps, and you can deliver your first order.")}</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {SETUP_STEPS.map(({ key, label }) => (
            <li key={key} className="flex items-center gap-1.5">
              {data.isDone[key] ? (
                <CircleCheck aria-label={t("Done")} className="h-5 w-5 text-good" />
              ) : (
                <Circle aria-hidden className="h-5 w-5 text-muted-foreground" />
              )}
              {t(label)}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/setup">{t("Continue setup")}</Link>
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t("Hide this")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
