"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { SETUP_STEPS, useSetupProgress } from "../hooks/useSetupProgress";
import { AgentStep } from "./AgentStep";
import { PricesStep } from "./PricesStep";
import { StockStep } from "./StockStep";
import { UpiStep } from "./UpiStep";

export function SetupPage() {
  const { t, tError } = useTranslation();
  const { data, error, retry } = useSetupProgress();

  if (error) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-destructive">{tError(error)}</p>
        <Button variant="outline" onClick={retry}>
          {t("Try again")}
        </Button>
      </div>
    );
  }
  return data ? <Steps data={data} /> : <Skeleton className="h-96 w-full" />;
}

function Steps({ data }: { data: NonNullable<ReturnType<typeof useSetupProgress>["data"]> }) {
  const { t } = useTranslation();
  // Opens at the first step that isn't done. After that only the person moves it.
  const [current, setCurrent] = useState(() => {
    const firstOpen = SETUP_STEPS.findIndex(({ key }) => !data.isDone[key]);
    return firstOpen === -1 ? SETUP_STEPS.length : firstOpen;
  });
  const step = SETUP_STEPS[current]?.key;
  const goTo = (index: number) => () => setCurrent(index);
  const next = goTo(current + 1);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title={t("Set up your agency")}
        description={t("You can skip a step and come back to it later.")}
      />
      <ol className="grid grid-cols-4 gap-2">
        {SETUP_STEPS.map(({ key, label }, i) => (
          <li key={key}>
            <button
              type="button"
              aria-current={i === current ? "step" : undefined}
              onClick={goTo(i)}
              className={cn(
                "flex min-h-11 w-full flex-col items-start justify-center gap-1.5 text-left text-sm",
                i === current ? "font-semibold" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-full rounded-full",
                  data.isDone[key] ? "bg-good" : i === current ? "bg-primary" : "bg-border",
                )}
              />
              <span className="flex items-center gap-1">
                {data.isDone[key] && <CircleCheck aria-label={t("Done")} className="h-4 w-4 text-good" />}
                {t(label)}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <Card>
        <CardContent className="space-y-5">
          {step === "prices" && <PricesStep config={data.config.businessConfig} onNext={next} />}
          {step === "stock" && (
            <StockStep
              warehouse={data.warehouse}
              cylinderTypes={data.config.businessConfig.cylinderTypes}
              onNext={next}
            />
          )}
          {step === "agent" && <AgentStep agents={data.agents} onNext={next} />}
          {step === "upi" && (
            <UpiStep config={data.config.businessConfig} agencyName={data.config.agency.name} onNext={next} />
          )}
          {!step && <Finished />}
        </CardContent>
      </Card>

      {current > 0 && (
        <Button variant="ghost" onClick={goTo(current - 1)}>
          {t("Back")}
        </Button>
      )}
    </div>
  );
}

function Finished() {
  const { t } = useTranslation();
  const links = [
    { href: "/admin/customers/import", label: "Import your customers from Excel" },
    { href: "/admin/settings?page=order-qr", label: "Print the QR sticker customers scan to order" },
    { href: "/admin/dashboard", label: "Go to Today and add an order" },
  ];
  return (
    <>
      <div>
        <h2 className="text-xl font-bold">{t("What to do next")}</h2>
        <p className="text-muted-foreground">{t("You can open this setup again from Settings.")}</p>
      </div>
      <ul className="space-y-2">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Button asChild variant="outline" className="h-auto min-h-12 w-full justify-start py-2 text-left whitespace-normal">
              <Link href={href}>{t(label)}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
