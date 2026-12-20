import { redirect } from "next/navigation";

// Live Tracking became a tab of Dispatch. Kept for saved links.
export default function TrackingPage() {
  redirect("/admin/dispatch?tab=map");
}
