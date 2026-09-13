import { UtilityAuthWrapper } from "@/providers/UtilityAuthWrapper";
import { UtilityShell } from "@/module/shell/component/UtilityShell";

export default function UtilityProtectedLayout({ children }: LayoutProps<"/utility">) {
  return (
    <UtilityAuthWrapper>
      <UtilityShell>{children}</UtilityShell>
    </UtilityAuthWrapper>
  );
}
