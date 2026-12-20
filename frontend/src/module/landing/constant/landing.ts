import { Banknote, BookOpenText, KeyRound, Package, Route, Warehouse, type LucideIcon } from "lucide-react";

export const LOGIN_HREF = "/admin/login"; // has tabs for customers and delivery agents

export const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Package, title: "Take orders", text: "Customers order in Hindi or English, or you enter it for them." },
  { icon: Route, title: "Send the right agent", text: "See who is free, who is near and what is on each truck." },
  {
    icon: KeyRound,
    title: "Prove every delivery",
    text: "The customer's OTP confirms the handover. Empties are counted at the door.",
  },
  {
    icon: BookOpenText,
    title: "Keep the khata clean",
    text: "Every udhar entry and repayment, with a limit for each customer.",
  },
  {
    icon: Warehouse,
    title: "Know your stock",
    text: "Filled and empty cylinders in each godown, with every movement recorded.",
  },
  { icon: Banknote, title: "Close the day", text: "Count cash and empties with each agent before they leave." },
];

// Sales copy, not gating: keep it in step with the plans and add-ons set in
// /utility (decisions D-10 to D-12 in register.md). Never shown in the app.
export interface Offer {
  name: string;
  price: string;
  note?: string;
  points: { text: string; price?: string }[];
}

export const OFFERS: Offer[] = [
  {
    name: "Free demo",
    price: "Free, to try it out",
    points: [
      { text: "1 godown" },
      { text: "1 delivery agent" },
      { text: "10 customers" },
      { text: "30 orders a month" },
      { text: "Udhar khata" },
    ],
  },
  {
    name: "Growth",
    price: "₹15,000, one time",
    note: "₹3,000 a year maintenance from the second year",
    points: [
      { text: "5 godowns" },
      { text: "15 delivery agents" },
      { text: "1,000 customers" },
      { text: "5,000 orders a month" },
      { text: "Udhar khata" },
      { text: "Report downloads and your own branding" },
    ],
  },
  {
    name: "Add-ons",
    price: "Pay yearly, only for what you use",
    points: [
      { text: "Delivery Pro, with live tracking", price: "₹8,000 a year" },
      { text: "Managing Pro, for managers and attendance", price: "₹5,000 a year" },
      { text: "Intelligence Pro, for reports and insights", price: "₹3,000 a year" },
    ],
  },
];
