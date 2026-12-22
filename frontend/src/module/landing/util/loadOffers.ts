import { FALLBACK_OFFERS, type PublicOffers } from "./offers";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api";
const HOUR = 3600;

/**
 * Runs on the website's server, at most once an hour, so no visitor waits for a
 * backend that is asleep. A failure keeps the page made last time; only the
 * build, which has no earlier page, uses the fallback.
 */
export async function loadOffers(): Promise<PublicOffers> {
  try {
    const response = await fetch(`${API_BASE_URL}/public/offers`, {
      next: { revalidate: HOUR },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Offers: HTTP ${response.status}`);
    const offers: PublicOffers = await response.json();
    return offers.plans.length > 0 ? offers : FALLBACK_OFFERS;
  } catch (error) {
    if (process.env.NEXT_PHASE === "phase-production-build" || process.env.NODE_ENV !== "production") {
      return FALLBACK_OFFERS;
    }
    throw error;
  }
}
