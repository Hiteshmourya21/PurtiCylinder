import type { Metadata } from "next";
import { LandingPage } from "@/module/landing/component/LandingPage";

export const metadata: Metadata = {
  title: "CylinderKhata: run your LPG agency from your phone",
  description:
    "Orders, delivery agents, godown stock and udhar for LPG cylinder agencies, in Hindi and English.",
};

export default function RootPage() {
  return <LandingPage />;
}
