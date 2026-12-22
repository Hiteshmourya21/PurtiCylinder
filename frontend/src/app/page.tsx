import type { Metadata } from "next";
import { loadOffers } from "@/module/landing/util/loadOffers";
import { LandingPage } from "@/module/landing/component/LandingPage";

export const metadata: Metadata = {
  title: "CylinderKhata: run your LPG agency from your phone",
  description:
    "Orders, delivery agents, godown stock and udhar for LPG cylinder agencies, in Hindi and English.",
};

export default async function RootPage() {
  return <LandingPage offers={await loadOffers()} />;
}
