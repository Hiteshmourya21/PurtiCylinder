import {
  BellRing,
  FileSpreadsheet,
  History,
  Languages,
  MessageCircle,
  QrCode,
  ReceiptText,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

export const LOGIN_HREF = "/admin/login"; // has tabs for customers and delivery agents

// Only what comes without an add-on, or say so: visitors read this as a promise.
export const TOOLS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ReceiptText, title: "GST invoices", text: "With your GSTIN, HSN code and tax split. Print it or share it." },
  { icon: MessageCircle, title: "WhatsApp messages", text: "Receipts and reminders are written for you. You press send." },
  { icon: QrCode, title: "UPI straight to you", text: "A QR code for the exact amount. The money goes to your own UPI ID." },
  { icon: BellRing, title: "Refill reminders", text: "See which customers are about to run out, before they call someone else." },
  { icon: WalletCards, title: "Expenses and profit", text: "Write down fuel, wages and rent, and see what is left." },
  { icon: FileSpreadsheet, title: "Customers from Excel", text: "Bring your customer list and old udhar in one file." },
  { icon: History, title: "Money history", text: "Who took, changed or corrected money, and when." },
  { icon: Languages, title: "Hindi and English", text: "Everyone picks their own language." },
];

export const PEOPLE: { title: string; points: string[] }[] = [
  {
    title: "You, the owner",
    points: ["What needs your attention today", "Money in, money due and money with agents", "Full and empty stock in each godown"],
  },
  {
    title: "Your delivery agent",
    points: ["Today's deliveries, with call and map buttons", "What is on the truck right now", "Cash and empties to hand over at the end of the day"],
  },
  {
    title: "Your customer",
    points: ["Order again in a few taps", "See the udhar and every payment", "Get an OTP, so only they can confirm a delivery"],
  },
];

export const QUESTIONS: { question: string; answer: string }[] = [
  {
    question: "Do my customers have to install anything?",
    answer: "No. You can enter their orders yourself. Those who want to can order from a link or a QR code on their phone.",
  },
  {
    question: "I keep my khata in a notebook. How do I start?",
    answer: "Add your cylinder prices and stock, then type in your customers or bring them in one Excel file with what each one owes today.",
  },
  {
    question: "What if the internet is weak on the road?",
    answer: "Pages the agent has already opened stay readable without internet. A delivery is saved when the signal is back, as long as the app stays open.",
  },
  {
    question: "Can one agency see another agency's customers?",
    answer: "No. Each agency's data is kept apart, and phone numbers and addresses are stored encrypted.",
  },
  {
    question: "Can I take my data out?",
    answer: "Yes. On plans with report downloads, orders, customers and payments open in Excel.",
  },
];

/** Sample stock for the picture. */
export const STOCK = [
  { size: "5", full: 40, empty: 12 },
  { size: "14.2", full: 126, empty: 38 },
  { size: "19", full: 54, empty: 21 },
  { size: "47.5", full: 9, empty: 4 },
] as const;
