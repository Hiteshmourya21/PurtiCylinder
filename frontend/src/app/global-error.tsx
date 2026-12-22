"use client";

import { useEffect } from "react";
import { reportError } from "@/utils/errorReporting/reportError";

/** The last resort, when even the language and the styles may be missing. So both languages, and its own styles. */
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "96px 24px", textAlign: "center" }}>
        <h1 style={{ fontSize: 20 }}>CylinderKhata stopped working</h1>
        <p lang="hi">ऐप रुक गया है।</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ minHeight: 48, padding: "0 24px", fontSize: 16 }}
        >
          Open again / फिर खोलें
        </button>
      </body>
    </html>
  );
}
