import type { Metadata } from "next";
import { LegalPage } from "@/module/legal/component/LegalPage";
import { PRIVACY } from "@/module/legal/content/privacy";

export const metadata: Metadata = {
  title: "Privacy Policy · CylinderKhata",
  description: "What personal data CylinderKhata holds, why, and your choices.",
};

export default function PrivacyPage() {
  return <LegalPage content={PRIVACY} />;
}
