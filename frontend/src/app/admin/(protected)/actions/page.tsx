import { redirect } from "next/navigation";

// The Action Center became Today. Kept for saved links.
export default function AdminActionsPage() {
  redirect("/admin/dashboard");
}
