"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Stars, STAR_COUNT } from "@/components/Stars";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUserRateOrderApi } from "@/hooks/api/orders/useUserOrdersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";

export function RateDeliveryCard({ order }: { order: Order }) {
  const { t } = useTranslation();
  const rate = useUserRateOrderApi();
  const [isEditing, setIsEditing] = useState(false);
  const [stars, setStars] = useState(order.rating?.stars ?? 0);
  const [note, setNote] = useState(order.rating?.note ?? "");

  if (order.rating && !isEditing) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div>
          <h2 className="font-semibold">{t("Your rating")}</h2>
          <Stars value={order.rating.stars} className="h-5 w-5" />
          {order.rating.note && <p className="text-muted-foreground">{order.rating.note}</p>}
        </div>
        <Button variant="outline" onClick={() => setIsEditing(true)}>
          {t("Change")}
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-bold">{t("How was the delivery?")}</h2>
        <p className="text-sm text-muted-foreground">{t("Only your agency sees this, not the delivery agent.")}</p>
      </div>
      <div role="radiogroup" aria-label={t("How was the delivery?")} className="flex justify-between gap-1 sm:justify-start">
        {Array.from({ length: STAR_COUNT }, (_, i) => i + 1).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={stars === value}
            aria-label={t("{{stars}} out of 5 stars", { stars: value })}
            onClick={() => setStars(value)}
            className="flex size-12 items-center justify-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Star className={cn("size-9", value <= stars ? "fill-primary text-primary" : "text-muted-foreground")} />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="rating-note">{t("Anything to add? (optional)")}</Label>
            <Textarea id="rating-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          </div>
          <Button
            className="h-12 w-full text-base"
            disabled={rate.isPending}
            onClick={() =>
              rate.mutate(
                { orderId: order._id, stars, note },
                {
                  onSuccess: () => {
                    toast.success(t("Thank you for your rating."));
                    setIsEditing(false);
                  },
                },
              )
            }
          >
            {t("Send rating")}
          </Button>
        </>
      )}
    </section>
  );
}
