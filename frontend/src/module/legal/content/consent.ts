import type { Role } from "@/types";

// The short notice before someone agrees: what is used, who sees it. Keep it in
// step with privacy.ts. English here; Hindi in constant/translations/hi.ts.
export const CONSENT_POINTS: Partial<Record<Role, string[]>> = {
  consumer: [
    "Your agency uses your name, phone, address and delivery location to bring your cylinders.",
    "Your orders, payments, udhar and cylinders are kept as your agency's records.",
    "The delivery agent bringing your order sees your name, phone, address and location.",
  ],
  delivery_agent: [
    "Your location is collected while the app is open, if your agency uses live tracking, nearest-agent assignment or attendance. It is never collected while the app is closed.",
    "Your agency sees your location. A customer can see it while you deliver to them.",
    "Your deliveries, cash, cylinders and attendance are kept as your agency's records.",
    "Use customers' phones and addresses only for their deliveries.",
  ],
  manager: [
    "Your name, phone and email are used for your account.",
    "What you do in the app is recorded, and your agency's owner can see it.",
    "Use customers' and agents' details only for your work.",
  ],
  admin: [
    "Your name, phone and email are used to run your account.",
    "Your agency decides what is recorded about its customers and staff, and answers for it.",
    "You agree for the agency as well as for yourself.",
  ],
};
