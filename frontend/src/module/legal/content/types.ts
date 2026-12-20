import type { Locale } from "@/types";

// `{{field}}` inside a text is replaced by that value from constant/legal.ts.
export type LegalBlock =
  | string
  | { list: string[] }
  | { steps: string[] }
  | { rows: [term: string, text: string][] }
  | { links: { href: string; label: string }[] };

export interface LegalSection {
  heading: string;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  title: string;
  intro: string;
  sections: LegalSection[];
}

export type LegalContent = Record<Locale, LegalDocument>;
