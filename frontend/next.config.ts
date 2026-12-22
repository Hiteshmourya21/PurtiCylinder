import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This is a monorepo (backend/, frontend/, App/ each with their own
  // lockfile) — pin the workspace root explicitly so Turbopack doesn't have
  // to guess between this and the repo-root lockfile.
  // Without internet, a tap on a link waits and opens when it is back. Without
  // this, the browser leaves the app for its own error page.
  experimental: { useOffline: true },
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
