"use client";

import { LoadError } from "@/components/LoadError";
import { PageLoading } from "@/components/PageLoading";
import type { RequestError } from "@/utils/api/request";

/** Shown until the server says who is signed in. A signed-out person is already on the way to the login. */
export function PortalLoading({
  error,
  isStuck,
  onRetry,
}: {
  error: RequestError | null;
  isStuck: boolean;
  onRetry: () => unknown;
}) {
  const isSignedOut = error?.statusCode === 401 || error?.statusCode === 403;
  return (
    <main data-loading-screen className="mx-auto w-full max-w-5xl p-4 pt-20">
      {isStuck && !isSignedOut ? <LoadError onRetry={onRetry} /> : <PageLoading />}
    </main>
  );
}
