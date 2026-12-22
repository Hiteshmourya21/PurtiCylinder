"use client";

import { PageError } from "@/components/PageError";

/** For the public pages, the logins, and a portal whose menu itself broke. */
export default function ErrorPage({ error }: { error: Error }) {
  return (
    <main className="mx-auto w-full max-w-lg p-4 pt-24">
      <PageError error={error} home="/" />
    </main>
  );
}
