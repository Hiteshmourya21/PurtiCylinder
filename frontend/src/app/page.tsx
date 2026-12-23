import type { Metadata } from "next";
import { loadOffers } from "@/module/landing/util/loadOffers";
import { LandingPage } from "@/module/landing/component/LandingPage";

const title = "CylinderKhata: run your LPG agency from your phone";
const description = "Orders, delivery agents, godown stock and udhar for LPG cylinder agencies, in Hindi and English.";

// The picture that WhatsApp and others show with the link is opengraph-image.png beside this file.
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", locale: "en_IN", siteName: "CylinderKhata" },
  twitter: { card: "summary_large_image" },
};

export default async function RootPage() {
  return <LandingPage offers={await loadOffers()} />;
}
