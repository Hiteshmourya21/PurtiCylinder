"use client";

import { useTranslation } from "@/hooks/utilities/useTranslation";
import { QueueRow } from "@/module/today/component/QueueRow";
import type { CustomerApproval } from "@/types";
import { formatRelativeTime, pickupQuantityText, refName } from "@/utils/format";
import { PickupAnswer } from "./PickupAnswer";

/** In the bell: what an agent asked this customer. */
export function UserApprovals({ approvals }: { approvals: CustomerApproval[] }) {
  const { t } = useTranslation();
  return approvals.map(({ ref, subject, requestedAt }) => (
    <QueueRow
      key={ref}
      highlight
      title={t("{{agent}} wants to collect empty cylinders", { agent: refName(subject.agent) })}
      detail={[pickupQuantityText(subject), t("Waiting"), formatRelativeTime(requestedAt)].join(" · ")}
      actions={<PickupAnswer request={subject} />}
    />
  ));
}
