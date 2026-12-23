import type { GeoPoint } from "@/types";

const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const PAIR = String.raw`${NUMBER}\s*,\s*${NUMBER}`;

// Best first. A long Google Maps link can hold several: the pin itself (!3d…!4d…),
// the place searched for, and last the middle of the map the person was looking at.
const IN_LINK = [
  new RegExp(`!3d${NUMBER}!4d${NUMBER}`, "g"),
  new RegExp(String.raw`[?&](?:q|query|ll|destination|daddr)=(?:loc:)?${PAIR}`, "g"),
  new RegExp(String.raw`/(?:search|place|dir/[^/]*)/${PAIR}`, "g"),
  new RegExp(`@${PAIR}`, "g"),
];
const ONLY_NUMBERS = new RegExp(String.raw`^\(?\s*${PAIR}\s*\)?$`);
// 28°36'50.0"N 77°12'32.4"E, as Google Maps shows a dropped pin on a computer.
const DEGREES = /(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]\s*([NSEW])/gi;

function toPoint(lat: number, lng: number): GeoPoint | null {
  const isReal = Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0);
  return isReal ? { lat, lng } : null;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    return text;
  }
}

/** A link from the Share button. It says nothing until the server has seen where it leads. */
export const isShortMapsLink = (text: string) => /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//.test(text.trim());

/** The place in a copied Google Maps link, or in copied numbers. Null when there is none. */
export function parseMapPoint(raw: string): GeoPoint | null {
  const text = decode(raw.trim());

  const numbers = ONLY_NUMBERS.exec(text);
  if (numbers) return toPoint(Number(numbers[1]), Number(numbers[2]));

  const degrees = [...text.matchAll(DEGREES)].map(([, d, m, s, side]) => ({
    value: (Number(d) + Number(m) / 60 + Number(s) / 3600) * (/[SW]/i.test(side) ? -1 : 1),
    isLat: /[NS]/i.test(side),
  }));
  const lat = degrees.find((part) => part.isLat);
  const lng = degrees.find((part) => !part.isLat);
  if (lat && lng) return toPoint(lat.value, lng.value);

  if (!/^https?:\/\//.test(text)) return null;
  for (const pattern of IN_LINK) {
    // In a link with a route, the last one is where it ends.
    const match = [...text.matchAll(pattern)].at(-1);
    if (match) return toPoint(Number(match[1]), Number(match[2]));
  }
  return null;
}

/** The first link in a shared text, such as "Verma Sweets https://maps.app.goo.gl/…". */
export const findLink = (text: string) => /https?:\/\/\S+/.exec(text)?.[0] ?? null;
