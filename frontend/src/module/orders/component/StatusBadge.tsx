import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { OrderStatus, PaymentStatus } from "@/types";
import { ORDER_STATUS_STYLES, PAYMENT_STATUS_STYLES } from "../util/statusStyles";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  const style = ORDER_STATUS_STYLES[status];
  return <Badge className={style.className}>{t(style.label)}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation();
  const style = PAYMENT_STATUS_STYLES[status];
  return <Badge className={style.className}>{t(style.label)}</Badge>;
}
