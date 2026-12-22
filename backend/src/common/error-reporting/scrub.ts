/**
 * Takes personal details out of an error's text before it leaves the server
 * (DPDP). Database errors like to quote the value they choked on.
 * Same rules as the frontend's utils/errorReporting/scrub.ts.
 */
export function scrub(text: string): string {
  return text
    .replace(/mongodb(\+srv)?:\/\/\S+/g, '[url]')
    .replace(/dup key: \{[^}]*\}/g, 'dup key: [removed]')
    .replace(/"[^"]*"/g, '"[removed]"')
    .replace(/\benc:\S+/g, '[removed]')
    .replace(/[^\s@'"<>()]+@[^\s@'"<>()]+/g, '[email]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/-?\d{1,3}\.\d{4,}/g, '[number]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[number]')
    .slice(0, 1000);
}
