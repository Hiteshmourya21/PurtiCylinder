import type { MetadataRoute } from "next";

// Lets a phone add the website to its home screen as an app. There is no
// service worker on purpose: an old udhar figure shown offline is worse than none.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CylinderKhata",
    short_name: "CylinderKhata",
    description: "Orders, delivery, stock and udhar for LPG cylinder agencies",
    // Sends each signed-in person to their own portal.
    start_url: "/",
    display: "standalone",
    background_color: "#111318",
    theme_color: "#111318",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
