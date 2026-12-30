import { totalCylinders, deliveredSoFar } from "@/module/orders/util/partialOrder";
import { PAYMENT_METHOD_LABEL } from "@/constant/paymentMethod";
import type { Order, PaymentMethod } from "@/types";
import { formatCylinderMap, formatMoney, refName } from "./format";

type Translate = (source: string, params?: Record<string, string | number>) => string;

const INDIA_CODE = "91";

/** Digits with the country code, as wa.me wants them. Null when it isn't an Indian mobile number. */
export function whatsAppNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const local = digits.length === 12 && digits.startsWith(INDIA_CODE) ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `${INDIA_CODE}${local}` : null;
}

/** Opens a chat with the text filled in. Nothing is sent until the person presses Send. */
export function whatsAppUrl(phone: string | null | undefined, text: string): string | null {
  const number = whatsAppNumber(phone);
  return number && `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// The messages below go out in the language the sender uses the app in.
// Blank parts are left out, so a message never shows an empty label.
const lines = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join("\n");

const greeting = (t: Translate, name: string) => t("Hello {{name}},", { name });
const signature = (t: Translate, agencyName: string | undefined) => agencyName && `- ${agencyName}`;
const orderNumber = (order: Order) => `#${order._id.slice(-6).toUpperCase()}`;

export function udharReminderMessage(
  t: Translate,
  { name, balance, agencyName }: { name: string; balance: number; agencyName?: string },
): string {
  return lines(
    greeting(t, name),
    t("Your udhar balance is {{amount}}. Please pay it when you can.", { amount: formatMoney(balance) }),
    t("If you have already paid, please ignore this message."),
    signature(t, agencyName),
  );
}

export function refillReminderMessage(
  t: Translate,
  { name, link, agencyName }: { name: string; link: string; agencyName?: string },
): string {
  return lines(
    greeting(t, name),
    t("Your gas cylinder may be due for a refill. Reply here to order, and we will deliver it."),
    `${t("Or order online")}: ${link}`,
    signature(t, agencyName),
  );
}

export function locationRequestMessage(
  t: Translate,
  { name, link, agencyName }: { name: string; link: string; agencyName?: string },
): string {
  return lines(
    greeting(t, name),
    t("Please send us your delivery location, so that our agent finds you easily. At the delivery place, open this link and press the button:"),
    link,
    signature(t, agencyName),
  );
}

/** For groups and broadcast lists, so it names nobody. */
export function orderLinkMessage(t: Translate, { link, agencyName }: { link: string; agencyName: string }): string {
  return lines(
    t("Order your gas cylinder online:"),
    link,
    t("Sign in with your phone number and password. If you don't have a password, ask us."),
    signature(t, agencyName),
  );
}

export function inviteMessage(
  t: Translate,
  invite: { name: string; phone: string; password: string; signInUrl: string; agencyName?: string },
): string {
  return lines(
    greeting(t, invite.name),
    t("You can now order your gas cylinders and see your khata online."),
    `${t("Open")}: ${invite.signInUrl}`,
    `${t("Phone")}: ${invite.phone}`,
    `${t("Password")}: ${invite.password}`,
    t("Please change the password after you sign in, and don't share it."),
    signature(t, invite.agencyName),
  );
}

/** What fits the order now: a confirmation before delivery, a receipt after it. Null once cancelled. */
export function orderMessage(t: Translate, order: Order, agencyName?: string): string | null {
  if (order.status === "cancelled") return null;
  const name = refName(order.consumer, "");
  const delivered = deliveredSoFar(order);

  if (totalCylinders(delivered) === 0) {
    return lines(
      greeting(t, name),
      t("We have received your order {{order}}.", { order: orderNumber(order) }),
      `${t("Cylinders")}: ${formatCylinderMap(order.originQuantity)}`,
      `${t("Total")}: ${formatMoney(order.totalAmount)}`,
      signature(t, agencyName),
    );
  }

  // Udhar counts as "collected" on the order, but the customer hasn't paid it yet.
  const sum = (isUdhar: boolean) =>
    order.paymentHistory
      .filter((payment) => (payment.method === "credit") === isUdhar)
      .reduce((total, payment) => total + payment.amount, 0);
  const onUdhar = sum(true);
  return lines(
    greeting(t, name),
    t(
      totalCylinders(order.quantity) > 0
        ? "Part of your order {{order}} has been delivered."
        : "Your order {{order}} has been delivered.",
      { order: orderNumber(order) },
    ),
    `${t("Delivered")}: ${formatCylinderMap(delivered)}`,
    `${t("Total")}: ${formatMoney(order.totalAmount)}`,
    `${t("Paid")}: ${formatMoney(sum(false))}`,
    onUdhar > 0 && `${t("Added to udhar")}: ${formatMoney(onUdhar)}`,
    order.amountRemaining > 0 && `${t("Balance Due")}: ${formatMoney(order.amountRemaining)}`,
    signature(t, agencyName),
  );
}

/** One visit, from what the agent just saved: the order itself may not have reloaded yet. */
export function visitReceiptMessage(
  t: Translate,
  order: Order,
  visit: {
    delivered: Record<string, number>;
    empties: Record<string, number>;
    payments: { amount: number; method: PaymentMethod }[];
    unpaid: number;
  },
  agencyName?: string,
): string {
  const { delivered, empties, payments, unpaid } = visit;
  const money = payments.filter(({ method }) => method !== "credit" && method !== "advance");
  const total = (method: PaymentMethod) =>
    payments.filter((payment) => payment.method === method).reduce((sum, { amount }) => sum + amount, 0);
  return lines(
    greeting(t, refName(order.consumer, "")),
    t("Delivery receipt for your order {{order}}.", { order: orderNumber(order) }),
    totalCylinders(delivered) > 0 && `${t("Delivered")}: ${formatCylinderMap(delivered)}`,
    totalCylinders(empties) > 0 && `${t("Empties collected")}: ${formatCylinderMap(empties)}`,
    money.length > 0 &&
      `${t("Paid")}: ${money.map(({ amount, method }) => `${formatMoney(amount)} ${t(PAYMENT_METHOD_LABEL[method])}`).join(" + ")}`,
    total("advance") > 0 && `${t("Paid from advance")}: ${formatMoney(total("advance"))}`,
    total("credit") > 0 && `${t("Added to udhar")}: ${formatMoney(total("credit"))}`,
    unpaid > 0 && `${t("Still to be paid")}: ${formatMoney(unpaid)}`,
    signature(t, agencyName),
  );
}
