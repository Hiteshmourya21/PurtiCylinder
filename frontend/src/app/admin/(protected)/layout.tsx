import { AdminAuthWrapper } from "@/providers/AdminAuthWrapper";
import { AdminShell } from "@/module/shell/component/AdminShell";

export default function AdminProtectedLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminAuthWrapper>
      <AdminShell>{children}</AdminShell>
    </AdminAuthWrapper>
  );
}
