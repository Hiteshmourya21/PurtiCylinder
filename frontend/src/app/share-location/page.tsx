import type { Metadata } from "next";
import { ShareLocationPage } from "@/module/shareLocation/component/ShareLocationPage";

export const metadata: Metadata = {
  title: "Send your delivery location · CylinderKhata",
  robots: { index: false },
};

export default function Page() {
  return <ShareLocationPage />;
}
