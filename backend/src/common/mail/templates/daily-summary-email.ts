import { escapeHtml, RenderedEmail } from './onboarding-email';

export type SummaryLanguage = 'en' | 'hi';

export interface DailySummary {
  /** The Indian calendar day it is about, as YYYY-MM-DD. */
  date: string;
  orders: number;
  cylinders: number;
  cash: number;
  upi: number;
  card: number;
  /** Udhar customers paid back, apart from any order. */
  udharPaidBack: number;
  newUdhar: number;
  lowStock: { cylinderType: string; filledStock: number }[];
}

// The one place where the backend writes in the reader's language: an email
// has no frontend to translate it.
const TEXT = {
  en: {
    title: 'Your day in numbers',
    delivered: 'Orders delivered',
    cylinders: 'Cylinders delivered',
    cash: 'Cash from orders',
    upi: 'UPI from orders',
    card: 'Card from orders',
    udharPaidBack: 'Old udhar received',
    newUdhar: 'New udhar given',
    lowStock: 'Low stock now',
    filled: 'filled',
    open: 'Open CylinderKhata',
    footer: 'You get this because daily summary is on. Turn it off in Settings.',
  },
  hi: {
    title: 'दिन का हिसाब',
    delivered: 'डिलीवर हुए ऑर्डर',
    cylinders: 'डिलीवर हुए सिलेंडर',
    cash: 'ऑर्डर से नकद',
    upi: 'ऑर्डर से UPI',
    card: 'ऑर्डर से कार्ड',
    udharPaidBack: 'पुराना उधार मिला',
    newUdhar: 'नया उधार दिया',
    lowStock: 'अभी कम स्टॉक',
    filled: 'भरे',
    open: 'CylinderKhata खोलें',
    footer: 'रोज़ का हिसाब चालू है, इसलिए यह ईमेल आया है। इसे सेटिंग में बंद कर सकते हैं।',
  },
};

export function renderDailySummaryEmail(params: {
  agencyName: string;
  language: SummaryLanguage;
  summary: DailySummary;
  appUrl: string;
}): RenderedEmail {
  const { agencyName, summary, appUrl } = params;
  const text = TEXT[params.language];
  const locale = params.language === 'hi' ? 'hi-IN' : 'en-IN';
  const day = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${summary.date}T00:00:00Z`));
  const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const rows = [
    [text.delivered, String(summary.orders)],
    [text.cylinders, String(summary.cylinders)],
    [text.cash, rupees(summary.cash)],
    [text.upi, rupees(summary.upi)],
    // Few agencies take cards.
    ...(summary.card > 0 ? [[text.card, rupees(summary.card)]] : []),
    [text.udharPaidBack, rupees(summary.udharPaidBack)],
    [text.newUdhar, rupees(summary.newUdhar)],
  ];
  if (summary.lowStock.length > 0) {
    const stock = summary.lowStock.map(
      (item) => `${item.cylinderType} kg: ${item.filledStock} ${text.filled}`,
    );
    rows.push([text.lowStock, stock.join(', ')]);
  }

  const html = `
    <div style="max-width:480px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;color:#111827;">
      <p style="font-size:14px;color:#4b5563;margin:0 0 4px;">${escapeHtml(agencyName)}, ${day}</p>
      <h1 style="font-size:22px;margin:0 0 16px;">${text.title}</h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:16px;">
        ${rows
          .map(
            ([label, value]) =>
              `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e7eb;color:#4b5563;">${label}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;">${escapeHtml(value)}</td></tr>`,
          )
          .join('')}
      </table>
      <p style="margin:20px 0;"><a href="${escapeHtml(appUrl)}" style="color:#2563eb;font-size:16px;">${text.open}</a></p>
      <p style="font-size:13px;color:#6b7280;margin:0;">${text.footer}</p>
    </div>
  `.trim();

  return {
    subject: `${agencyName}: ${day}`,
    html,
    text: [
      `${agencyName}, ${day}`,
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      `${text.open}: ${appUrl}`,
      '',
      text.footer,
    ].join('\n'),
  };
}
