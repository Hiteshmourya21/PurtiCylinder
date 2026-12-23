// The business behind CylinderKhata, as shown on /privacy, /terms and
// /delete-account. Fill every value before release (manualSetup.md): an empty
// one shows as a highlighted "to be added" on the page.
export const LEGAL = {
  /** Legal name, exactly as on the Play Store listing. */
  company: "VIZWORLDS",
  address: "Bhilai, Chhattisgarh, India",
  /** Support address. Also receives account deletion requests. */
  email: "vijay@vizworlds.com",
  /** The person who answers privacy complaints. */
  grievanceOfficer: "",
  /** The company that runs the server. */
  serverHost: "",
  /** Where the database is, for example "Mumbai, India". */
  databaseRegion: "",
  /** For example: "Payments are not refunded, except where the law requires it." */
  refundTerms: "",
  refundTermsHi: "",
  /** City whose courts hear a dispute. */
  courtCity: "",
  /** For example "1 January 2027". */
  effectiveDate: "",
};

/** Mobile number that answers "Contact support" on WhatsApp. Empty: people write to the email above. */
export const SUPPORT_WHATSAPP = "";

/**
 * The version people agree to (YYYY-MM-DD). Change it when the terms or privacy
 * pages change in a way that matters: everyone is then asked again at their
 * next sign-in. Leave it for spelling fixes.
 */
export const LEGAL_VERSION = "2026-12-23";

export type LegalField = keyof typeof LEGAL;

export const LEGAL_PAGES = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/delete-account", label: "Delete account" },
] as const;
