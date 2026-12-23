"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { toOfferCards, type PublicOffers } from "../util/offers";

// The platform team decides how many cards there are, so each count has its own width.
const LAYOUT = ["", "max-w-3xl", "max-w-4xl md:grid-cols-2", "md:grid-cols-2 lg:grid-cols-3"];

export function Pricing({ offers, onRequestDemo }: { offers: PublicOffers; onRequestDemo: () => void }) {
  const { t } = useTranslation();
  const cards = toOfferCards(t, offers);
  // The first plan that costs something is the one to sell.
  const main = offers.plans.findIndex((plan) => plan.price > 0);

  return (
    <div className={cn("mt-8 grid gap-5", LAYOUT[Math.min(cards.length, 3)])}>
      {cards.map((offer, index) => (
        <div
          key={offer.name}
          className={cn("flex flex-col gap-5 rounded-2xl border bg-card p-6", index === main && "border-2 border-primary")}
        >
          <div>
            <h3 className="font-semibold">{offer.name}</h3>
            <p className="mt-1 font-heading text-2xl font-bold">{offer.price}</p>
            {offer.note && <p className="mt-1 text-sm text-muted-foreground">{offer.note}</p>}
          </div>
          <ul className={cn("flex-1 space-y-2.5", cards.length === 1 && "gap-x-8 sm:columns-2")}>
            {offer.points.map((point) => (
              <li key={point.text} className="flex break-inside-avoid gap-2">
                <Check className="mt-1 h-4 w-4 shrink-0 text-good" />
                <span>
                  {point.text}
                  {point.detail && <span className="block text-sm text-muted-foreground">{point.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
          <Button size="lg" variant={index === main ? "default" : "outline"} onClick={onRequestDemo}>
            {t("Request a demo")}
          </Button>
        </div>
      ))}
    </div>
  );
}
