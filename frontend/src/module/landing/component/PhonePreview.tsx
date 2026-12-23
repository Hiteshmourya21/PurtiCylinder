import { Bell, ListTodo, Menu, Package, Plus, Truck, Users } from "lucide-react";
import { Brand } from "@/components/Brand";
import { cn } from "@/lib/utils";
import { chip, line } from "./SampleCard";

type Translate = (source: string, params?: Record<string, string | number>) => string;

const FIGURES = [
  { label: "Active Deliveries", value: "6", color: "" },
  { label: "Collected today", value: "₹14,640", color: "text-good" },
  { label: "Cash with agents", value: "₹8,900", color: "text-warn" },
  { label: "Udhar", value: "₹43,250", color: "text-bad" },
];
const TABS = [Package, Users, ListTodo, Truck, Menu];

/** The owner's Today page with made-up data. Drawn, not a screenshot, so it follows the language and stays sharp. */
export function PhonePreview({ t, className }: { t: Translate; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "w-[17.5rem] rounded-[2.25rem] border-[7px] border-b-0 border-[#111318] bg-background text-foreground shadow-2xl rounded-b-none select-none",
        className,
      )}
    >
      <div className="dark flex h-12 items-center justify-between rounded-t-[1.7rem] bg-sidebar px-4 text-foreground">
        <Brand name="Sharma Gas Agency" />
        <Bell className="h-4 w-4 shrink-0" />
      </div>
      <div className="flex items-center justify-between bg-card px-4 py-3">
        <b className="font-heading text-lg">{t("Today")}</b>
        <span className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground">
          <Plus className="h-3.5 w-3.5" /> {t("New")}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 p-3">
        {FIGURES.map(({ label, value, color }) => (
          <div key={label} className="rounded-xl border bg-card p-2.5">
            <p className="truncate text-[11px] text-muted-foreground">{t(label)}</p>
            <b className={cn("font-heading text-base tabular-nums", color)}>{value}</b>
          </div>
        ))}
      </div>
      <div className="mx-3 grid gap-2.5 rounded-t-xl border border-b-0 bg-card p-3 text-sm">
        <div className={line}>
          <b>Verma Sweets</b>
          <span className={cn(chip, "bg-warn-bg text-warn")}>{t("New order")}</span>
        </div>
        <div className={cn(line, "text-xs text-muted-foreground")}>
          <span>19 kg × 2</span>
          <span className="tabular-nums">₹3,600</span>
        </div>
        <span className="rounded-lg border py-2 text-center text-xs font-medium">{t("Assign Agent")}</span>
      </div>
      <div className="flex h-12 items-center justify-around border-t bg-card">
        {TABS.map((Icon, index) => (
          <Icon key={index} className={cn("h-[18px] w-[18px]", index === 2 ? "text-primary" : "text-muted-foreground")} />
        ))}
      </div>
    </div>
  );
}
