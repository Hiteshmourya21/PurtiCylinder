import { DeliveryAuthWrapper } from "@/providers/DeliveryAuthWrapper";
import { DeliveryShell } from "@/module/shell/component/DeliveryShell";

export default function DeliveryProtectedLayout({ children }: LayoutProps<"/delivery">) {
  return (
    <DeliveryAuthWrapper>
      <DeliveryShell>{children}</DeliveryShell>
    </DeliveryAuthWrapper>
  );
}
