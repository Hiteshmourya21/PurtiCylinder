"use client";

import Link from "next/link";
import { ArrowRight, Factory, PencilLine, ShoppingCart, Truck, User, Warehouse, type LucideIcon } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { CylinderHistoryRow, CylinderPlace } from "@/types";
import { formatMoney, formatTime } from "@/utils/format";

// English keys, translated where they are shown.
const TITLE: Record<CylinderHistoryRow["type"], string> = {
  purchased: "Bought new cylinders",
  given_back: "Given back to the factory",
  empty_out: "Sent for refill",
  filled_in: "Came back filled",
  faulty_out: "Faulty sent to the factory",
  order_dispatch: "Loaded on the truck",
  agent_spare_load: "Spare loaded without an order",
  order_return: "Brought back from an order",
  agent_empty_return: "Empties brought back",
  agent_filled_return: "Filled brought back",
  agent_faulty_return: "Faulty brought back",
  transfer_out: "Moved to another warehouse",
  transfer_in: "Moved to another warehouse",
  manual_adjustment: "Stock corrected",
  delivered: "Delivered",
  collected: "Empties collected",
  person_corrected: "Cylinders corrected",
};

const PLACE_ICON: Record<CylinderPlace["kind"], LucideIcon> = {
  factory: Factory,
  warehouse: Warehouse,
  agent: Truck,
  customer: User,
};

const HREF: Partial<Record<CylinderPlace["kind"], string>> = {
  agent: "/admin/delivery-agents",
  customer: "/admin/customers",
};

export function CylinderHistoryItem({ row }: { row: CylinderHistoryRow }) {
  const { t } = useTranslation();
  const isCorrection = !row.from;
  const Icon = isCorrection ? PencilLine : row.type === "purchased" ? ShoppingCart : PLACE_ICON[row.to?.kind ?? "warehouse"];
  const lines = [
    { label: t("Filled"), map: row.filled },
    { label: t("Empty"), map: row.empty },
    { label: t("Faulty"), map: row.faulty },
    { label: t("At the factory"), map: row.factory },
  ].flatMap(({ label, map }) =>
    Object.entries(map)
      .filter(([, quantity]) => quantity !== 0)
      .map(([type, quantity]) => ({ key: `${label}-${type}`, label, type, quantity })),
  );
  const paid = row.cost ? row.cost.cylinders + row.cost.gas + row.cost.other : 0;

  return (
    <li className="flex items-start gap-3 p-4">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon aria-hidden className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-medium">{t(TITLE[row.type])}</p>
        <p className="flex flex-wrap items-center gap-x-1.5">
          {row.from && (
            <>
              <PlaceName place={row.from} />
              <ArrowRight aria-label={t("to")} className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </>
          )}
          {row.to && <PlaceName place={row.to} />}
        </p>
        {paid > 0 && <p>{t("Paid {{amount}}", { amount: formatMoney(paid) })}</p>}
        {!!row.refund && <p>{t("Got back {{amount}}", { amount: formatMoney(row.refund) })}</p>}
        {row.approvedBy && (
          <p className="text-sm">
            {row.approvedBy._id === row.actor?._id
              ? t("Customer has no phone, nobody approved it")
              : t("Approved by {{name}}", { name: row.approvedBy.name })}
          </p>
        )}
        {row.note && <p className="break-words text-sm">{row.note}</p>}
        <p className="text-sm text-muted-foreground">
          {formatTime(row.at)}
          {row.actor && <> · {t("By {{name}}", { name: row.actor.name })}</>}
          {row.order && (
            <>
              {" · "}
              <Link href={`/admin/orders/${row.order}`} className="text-link hover:underline">
                #{row.order.slice(-6).toUpperCase()}
              </Link>
            </>
          )}
        </p>
      </div>
      <ul className="shrink-0 text-right">
        {lines.map(({ key, label, type, quantity }) => (
          <li key={key} className="tabular-nums">
            <span className="font-semibold">
              {isCorrection && quantity > 0 ? "+" : ""}
              {quantity} × {type}kg
            </span>
            <span className="block text-sm text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

function PlaceName({ place }: { place: CylinderPlace }) {
  const { t } = useTranslation();
  const href = HREF[place.kind];
  if (place.kind === "factory") return <span>{t("Factory")}</span>;
  if (!place._id) return <span className="text-muted-foreground">{t("Deleted")}</span>;
  return href ? (
    <Link href={`${href}/${place._id}`} className="text-link hover:underline">
      {place.name}
    </Link>
  ) : (
    <span>{place.name}</span>
  );
}
