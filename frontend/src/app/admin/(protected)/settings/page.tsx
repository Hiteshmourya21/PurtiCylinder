import { Suspense } from "react";
import { SettingsPage } from "@/module/settings/component/SettingsPage";

export default function AdminSettingsPage() {
  return (
    <Suspense>
      <SettingsPage />
    </Suspense>
  );
}
