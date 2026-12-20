import { redirect } from "next/navigation";

// Delivery Ops became Dispatch. Kept for saved links.
export default function AdminDeliveryOpsPage() {
  redirect("/admin/dispatch");
}
