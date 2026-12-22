import type { BrowserClient, ErrorEvent } from "@sentry/browser";
import { scrub } from "./scrub";

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
/** The free plan takes 5,000 a month, for everybody together. */
const MAX_PER_PAGE_LOAD = 5;

let client: Promise<BrowserClient> | null = null;
let count = 0;

/** Only what helps to fix the bug: no user, no address with an id in it, no clicks, no requests. */
function keepUseful({ event_id, timestamp, platform, level, release, environment, sdk, exception }: ErrorEvent): ErrorEvent {
  return {
    type: undefined,
    event_id,
    timestamp,
    platform,
    level,
    release,
    environment,
    sdk,
    // "admin", "user", "delivery" or "utility".
    tags: { portal: window.location.pathname.split("/")[1] || "home" },
    exception: {
      values: exception?.values?.map(({ type, value, stacktrace }) => ({
        type,
        value: value && scrub(value),
        stacktrace,
      })),
    },
  };
}

// Loaded with the first error, so nobody downloads it otherwise.
async function createClient(): Promise<BrowserClient> {
  const { BrowserClient, defaultStackParser, makeFetchTransport } = await import("@sentry/browser");
  const created = new BrowserClient({
    dsn: DSN,
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    environment: process.env.NODE_ENV,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [],
    // Without this, Sentry stores the IP address.
    dataCollection: { userInfo: false },
    beforeSend: keepUseful,
  });
  created.init();
  return created;
}

/** Sends a bug to Sentry, if the site has a DSN. Never throws. */
export function reportError(error: unknown): void {
  // The server refused or didn't answer: not a bug here, and the person sees why.
  if (!DSN || !(error instanceof Error) || error.name === "RequestError" || error.name === "AbortError") return;
  if (++count > MAX_PER_PAGE_LOAD) return;
  client ??= createClient();
  client.then((ready) => ready.captureException(error)).catch(() => undefined);
}

/** Errors nobody caught. Returns the clean-up. */
export function reportUncaughtErrors(): () => void {
  const onError = (event: globalThis.ErrorEvent) => reportError(event.error);
  const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
