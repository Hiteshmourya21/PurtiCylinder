/**
 * Takes personal details out of an error before it leaves the phone (DPDP).
 * Same rules as the backend's common/error-reporting/scrub.ts.
 */
export function scrub(text: string): string {
  return text
    .replace(/mongodb(\+srv)?:\/\/\S+/g, "[url]")
    .replace(/dup key: \{[^}]*\}/g, "dup key: [removed]")
    .replace(/"[^"]*"/g, '"[removed]"')
    .replace(/\benc:\S+/g, "[removed]")
    .replace(/[^\s@'"<>()]+@[^\s@'"<>()]+/g, "[email]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]")
    .replace(/-?\d{1,3}\.\d{4,}/g, "[number]")
    .replace(/\+?\d[\d\s-]{8,}\d/g, "[number]")
    .slice(0, 1000);
}
