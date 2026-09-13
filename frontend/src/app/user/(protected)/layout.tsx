import { UserAuthWrapper } from "@/providers/UserAuthWrapper";
import { UserShell } from "@/module/shell/component/UserShell";

export default function UserProtectedLayout({ children }: LayoutProps<"/user">) {
  return (
    <UserAuthWrapper>
      <UserShell>{children}</UserShell>
    </UserAuthWrapper>
  );
}
