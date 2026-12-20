import type { Metadata } from "next";
import { LegalPage } from "@/module/legal/component/LegalPage";
import { TERMS } from "@/module/legal/content/terms";

export const metadata: Metadata = {
  title: "Terms of Use · CylinderKhata",
  description: "The terms for using CylinderKhata.",
};

export default function TermsPage() {
  return <LegalPage content={TERMS} />;
}
