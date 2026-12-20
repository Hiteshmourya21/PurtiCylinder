import { LEGAL, type LegalField } from "@/constant/legal";

const FIELD = /\{\{(\w+)\}\}/;

// Fills `{{field}}` from constant/legal.ts. A value nobody has filled in yet
// is shown as such, never left out or guessed.
export function LegalText({ text, missing }: { text: string; missing: string }) {
  return text.split(FIELD).map((part, index) => {
    // split() puts the captured field names at the odd places.
    if (index % 2 === 0) return part;
    const field = part as LegalField;
    const value = LEGAL[field];
    if (!value) {
      return (
        <mark key={index} className="rounded bg-warn-bg px-1 text-warn">
          [{missing}: {field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}]
        </mark>
      );
    }
    return field === "email" ? (
      <a key={index} href={`mailto:${value}`} className="text-link underline">
        {value}
      </a>
    ) : (
      value
    );
  });
}
