import type { Metadata } from "next";
import { LegalPage } from "@/module/legal/component/LegalPage";
import { DELETE_ACCOUNT } from "@/module/legal/content/deleteAccount";

export const metadata: Metadata = {
  title: "Delete your account · CylinderKhata",
  description: "How to delete your CylinderKhata account, what is deleted and what stays.",
};

export default function DeleteAccountPage() {
  return <LegalPage content={DELETE_ACCOUNT} />;
}
