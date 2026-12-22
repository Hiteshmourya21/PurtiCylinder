"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order } from "@/types";
import { formatCylinderMap, refField, refName } from "@/utils/format";

export function ReorderStops({
  orders,
  onChange,
  onDone,
}: {
  orders: Order[];
  onChange: (ids: string[]) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();

  function move(from: number, to: number) {
    const ids = orders.map((order) => order._id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onChange(ids);
  }

  return (
    <Card className="pb-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t("Change order of stops")}</CardTitle>
        <Button onClick={onDone}>{t("Done")}</Button>
      </CardHeader>
      <CardContent className="px-0">
        <ol className="divide-y border-t">
          {orders.map((order, i) => {
            const name = refName(order.consumer);
            return (
              <li key={order._id} className="flex items-center gap-2 px-4 py-2.5">
                <span className="w-6 shrink-0 font-semibold tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{name}</span>
                  <span className="block truncate text-muted-foreground">
                    {[formatCylinderMap(order.quantity), refField<string>(order.consumer, "address")].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11"
                  aria-label={t("Move {{name}} up", { name })}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp className="h-5 w-5" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11"
                  aria-label={t("Move {{name}} down", { name })}
                  disabled={i === orders.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown className="h-5 w-5" />
                </Button>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
