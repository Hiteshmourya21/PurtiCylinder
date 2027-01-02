import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Cylinder, type CylinderSize } from "./Cylinder";
import { chip, line, SampleCard } from "./SampleCard";

type Translate = (source: string, params?: Record<string, string | number>) => string;

export interface IntroSlide {
  title: string;
  text: string;
  highlight?: boolean;
  picture: (t: Translate) => ReactNode;
}

const ROW: CylinderSize[] = ["14.2", "19", "47.5", "5"];

// The cards show made-up sample data, so they are hidden from screen readers;
// the title and text carry the meaning.
export const INTRO_SLIDES: IntroSlide[] = [
  {
    title: "Every cylinder, every rupee, accounted for.",
    text: "Run your whole LPG agency from your phone.",
    highlight: true,
    picture: () => (
      <div className="flex h-full max-h-64 w-full max-w-md items-end justify-center">
        {ROW.map((size) => (
          <Cylinder key={size} size={size} className="-mx-2 h-full w-0 flex-1" />
        ))}
      </div>
    ),
  },
  {
    title: "Orders come straight to you.",
    text: "Customers order in Hindi or English. You assign an agent in one tap.",
    picture: (t) => (
      <SampleCard>
        <div className={line}>
          <span className={cn(chip, "bg-warn-bg text-warn")}>{t("New order")}</span>
          <b className="tabular-nums">₹3,600</b>
        </div>
        <div className="flex items-center gap-3">
          <Cylinder size="19" className="h-16 w-auto short:h-9" />
          <div>
            <b>Verma Sweets</b>
            <p className="text-sm text-muted-foreground">19 kg × 2</p>
          </div>
        </div>
        <span className="rounded-lg bg-primary py-2.5 text-center font-medium text-primary-foreground short:py-1">
          {t("Assign Agent")}
        </span>
      </SampleCard>
    ),
  },
  {
    title: "Prove every delivery.",
    text: "The customer's OTP confirms it, and empties are counted at the door.",
    picture: (t) => (
      <SampleCard className="justify-items-center text-center">
        <b>{t("Delivery OTP")}</b>
        <p className="-mr-[0.2em] font-heading text-4xl font-extrabold tracking-[0.2em] short:text-2xl">4829</p>
        <span className={cn(chip, "bg-good-bg text-good")}>{t("{{n}} empties collected", { n: 6 })}</span>
      </SampleCard>
    ),
  },
  {
    title: "Udhar that always adds up.",
    text: "Every entry and repayment, with a limit for each customer.",
    picture: (t) => (
      <SampleCard>
        <div className={line}>
          <b>Verma Sweets</b>
          <span className="text-sm text-muted-foreground">{t("Limit {{amount}}", { amount: "₹20,000" })}</span>
        </div>
        <b className="font-heading text-3xl tabular-nums short:text-xl">₹7,360</b>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[37%] rounded-full bg-primary" />
        </div>
        <div className={cn(line, "text-sm")}>
          <span>{t("Payment")}, UPI</span>
          <b className="text-good tabular-nums">-₹5,000</b>
        </div>
      </SampleCard>
    ),
  },
  {
    title: "Close the day with no doubt.",
    text: "See what each agent collected, take it, and close the day.",
    picture: (t) => (
      <SampleCard>
        <div className={line}>
          <span>{t("Cash expected")}</span>
          <b className="tabular-nums">₹14,640</b>
        </div>
        <div className={line}>
          <span>{t("Cash received")}</span>
          <b className="tabular-nums">₹14,640</b>
        </div>
        <p className="rounded-lg bg-good-bg p-2.5 text-sm font-medium text-good short:p-1.5">
          {t("Everything matches")}
        </p>
      </SampleCard>
    ),
  },
];
