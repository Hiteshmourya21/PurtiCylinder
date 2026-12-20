// The business behind CylinderKhata, as shown on /privacy, /terms and
// /delete-account. Fill every value before release (manualSetup.md): an empty
// one shows as a highlighted "to be added" on the page.
export const LEGAL = {
  /** Legal name, exactly as on the Play Store listing. */
  company: "",
  address: "",
  /** Support address. Also receives account deletion requests. */
  email: "",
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

export type LegalField = keyof typeof LEGAL;

export const LEGAL_PAGES = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/delete-account", label: "Delete account" },
] as const;
