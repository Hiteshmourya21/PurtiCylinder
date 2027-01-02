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

// The quarter squares of an S2 cell, in the order its number counts them, and how each one is turned.
const CELL_ORDER = [
  [0, 1, 3, 2],
  [0, 2, 3, 1],
  [3, 2, 0, 1],
  [3, 1, 0, 2],
];
const CELL_TURN = [1, 0, 0, 3];
const CELL_LEVELS = 30;

/**
 * Roughly where a named place is, when its link has no numbers. Sharing a shop
 * or a school gives only its name and an id (0x<area>:0x<place>). The area is an
 * S2 cell number. It can be a few metres or a few kilometres off, so it may move
 * the map, but never set the pin.
 */
export function parseMapArea(url: string): GeoPoint | null {
  const cell = /0x([0-9a-f]{15,16}):0x[0-9a-f]+/i.exec(decode(url))?.[1];
  if (!cell) return null;
  // 3 bits for the side of the cube, then 2 bits for each level.
  const bits = BigInt(`0x${cell}`).toString(2).padStart(64, "0");
  const side = parseInt(bits.slice(0, 3), 2);
  if (side > 5) return null;

  let [i, j, turn] = [0, 0, side & 1];
  for (let level = 0; level < CELL_LEVELS; level++) {
    const position = parseInt(bits.slice(3 + level * 2, 5 + level * 2), 2);
    const quarter = CELL_ORDER[turn][position];
    i = i * 2 + (quarter >> 1);
    j = j * 2 + (quarter & 1);
    turn ^= CELL_TURN[position];
  }
  const onSide = (step: number) => {
    const s = (step + 0.5) / 2 ** CELL_LEVELS;
    return s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) * (1 - s)) / 3;
  };
  const [u, v] = [onSide(i), onSide(j)];
  const [x, y, z] = [
    [1, u, v],
    [-u, 1, v],
    [-u, -v, 1],
    [-1, -v, -u],
    [v, -1, -u],
    [v, u, -1],
  ][side];
  const toDegrees = 180 / Math.PI;
  return toPoint(Math.atan2(z, Math.hypot(x, y)) * toDegrees, Math.atan2(y, x) * toDegrees);
}
