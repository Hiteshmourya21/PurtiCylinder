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
