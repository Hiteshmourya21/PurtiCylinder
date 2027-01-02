import type { ReactNode } from "react";
import { Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Cylinder } from "./Cylinder";
import { chip, line, SampleCard } from "./SampleCard";

type Translate = (source: string, params?: Record<string, string | number>) => string;

const card = "max-w-none border shadow-sm";

/**
 * One made-up order from the call to the closed day. The sums belong together:
 * 2 cylinders of ₹1,800, ₹1,600 paid by UPI, so ₹2,000 goes on the khata.
 */
export const ORDER_STORY: { title: string; text: string; picture: (t: Translate) => ReactNode }[] = [
  {
    title: "The order comes in",
    text: "The customer orders on the phone, or you enter it while they are on the call.",
    picture: (t) => (
      <SampleCard className={card}>
        <div className={line}>
          <span className={cn(chip, "bg-warn-bg text-warn")}>{t("New order")}</span>
          <b className="tabular-nums">₹3,600</b>
        </div>
        <div className="flex items-center gap-3">
          <Cylinder size="19" className="h-14 w-auto" />
          <div>
            <b>Verma Sweets</b>
            <p className="text-sm text-muted-foreground">19 kg × 2</p>
          </div>
        </div>
      </SampleCard>
    ),
  },
  {
    title: "An agent takes it",
    text: "Pick an agent. The order shows on their phone with call and map buttons.",
    picture: (t) => (
      <SampleCard className={card}>
        <div className={line}>
          <b>Raju</b>
          <span className={cn(chip, "bg-link-bg text-link")}>{t("Out for delivery")}</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Truck className="h-8 w-8 shrink-0 text-primary" />
          <div>
            <p className="font-medium">Verma Sweets</p>
            <p className="text-muted-foreground">Station Road</p>
          </div>
        </div>
      </SampleCard>
    ),
  },
  {
    title: "The OTP proves it",
    text: "The customer tells the agent a code. Empties are counted at the door.",
    picture: (t) => (
      <SampleCard className={cn(card, "justify-items-center text-center")}>
        <b className="text-sm">{t("Delivery OTP")}</b>
        <p className="-mr-[0.2em] font-heading text-3xl font-extrabold tracking-[0.2em]">4829</p>
        <span className={cn(chip, "bg-good-bg text-good")}>{t("{{n}} empties collected", { n: 2 })}</span>
      </SampleCard>
    ),
  },
  {
    title: "The khata updates itself",
    text: "What was paid and what is left is written down at once, for both of you.",
    picture: (t) => (
      <SampleCard className={cn(card, "gap-1.5 text-sm")}>
        <div className={line}>
          <span>{t("Order")}</span>
          <span className="tabular-nums">₹3,600</span>
        </div>
        <div className={line}>
          <span>{t("Payment")}, UPI</span>
          <span className="text-good tabular-nums">-₹1,600</span>
        </div>
        <div className={cn(line, "border-t pt-2 text-base")}>
          <b>{t("Udhar")}</b>
          <b className="text-bad tabular-nums">₹2,000</b>
        </div>
      </SampleCard>
    ),
  },
  {
    title: "The day closes",
    text: "See what each agent collected, take it, and close the day.",
    picture: (t) => (
      <SampleCard className={cn(card, "gap-1.5 text-sm")}>
        <div className={line}>
          <span>{t("Expected")}</span>
          <b className="tabular-nums">₹14,640</b>
        </div>
        <div className={line}>
          <span>{t("Received")}</span>
          <b className="tabular-nums">₹14,640</b>
        </div>
        <p className="mt-1 rounded-lg bg-good-bg p-2 font-medium text-good">{t("Everything matches")}</p>
      </SampleCard>
    ),
  },
];
