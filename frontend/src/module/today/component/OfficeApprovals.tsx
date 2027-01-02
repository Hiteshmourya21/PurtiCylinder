"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PROBLEM_LABEL } from "@/constant/cylinderProblem";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { ProblemDecision } from "@/module/cylinderProblems/component/ProblemDecision";
import { CompletePartialDialog } from "@/module/orders/component/CompletePartialDialog";
import { ConfirmSlotDialog } from "@/module/orders/component/ConfirmSlotDialog";
import { ExtraLoadDialog } from "@/module/orders/component/ExtraLoadDialog";
import { RejectCompletionButton } from "@/module/orders/component/RejectCompletionButton";
import { VerifyOrderButton } from "@/module/orders/component/VerifyOrderButton";
import { deliveredSoFar, totalCylinders } from "@/module/orders/util/partialOrder";
import type { OfficeApproval, Order } from "@/types";
import { formatCylinderMap, formatDateTime, formatMoney, formatRelativeTime, refName } from "@/utils/format";
import { ManagerApprovalRow } from "./ManagerApprovalRow";
import { PickupApprovalRow } from "./PickupApprovalRow";
import { QueueRow } from "./QueueRow";

const orderName = (order: Order) => `#${order._id.slice(-6).toUpperCase()} · ${refName(order.consumer)}`;

/** In the bell: requests for the owner or manager, with the same buttons as on Today. */
export function OfficeApprovals({ approvals, onNavigate }: { approvals: OfficeApproval[]; onNavigate: () => void }) {
  return approvals.map((approval) => <ApprovalRow key={approval.ref} approval={approval} onNavigate={onNavigate} />);
}

function ApprovalRow({ approval, onNavigate }: { approval: OfficeApproval; onNavigate: () => void }) {
  const { t } = useTranslation();
  const agentOf = (order: Order) => (order.deliveryAgent ? refName(order.deliveryAgent) : t("Delivery agent"));
  const about = (...parts: (string | null | undefined | false)[]) =>
    [...parts, t("Waiting"), formatRelativeTime(approval.requestedAt)].filter(Boolean).join(" · ");

  switch (approval.kind) {
    case "manager_action":
      return <ManagerApprovalRow action={approval.subject} />;

    case "completion": {
      const order = approval.subject;
      const isShort = order.status === "partial-delivery";
      return (
        <QueueRow
          highlight
          title={t("{{agent}} asks to complete this order.", { agent: agentOf(order) })}
          href={`/admin/orders/${order._id}`}
          detail={about(
            orderName(order),
            isShort
              ? t("{{delivered}} of {{ordered}} delivered", {
                  delivered: totalCylinders(deliveredSoFar(order)),
                  ordered: totalCylinders(order.originQuantity),
                })
              : formatCylinderMap(order.originQuantity),
            !isShort && formatMoney(order.totalAmount),
          )}
          actions={
            <>
              <RejectCompletionButton orderId={order._id} />
              {isShort ? (
                <CompletePartialDialog order={order} />
              ) : (
                <VerifyOrderButton order={order} size="sm" label="Approve" />
              )}
            </>
          }
        />
      );
    }

    case "extra_load": {
      const order = approval.subject;
      if (!order.extraLoad) return null;
      return (
        <QueueRow
          highlight
          title={t("{{agent}} wants extra cylinders", { agent: agentOf(order) })}
          href={`/admin/orders/${order._id}`}
          detail={about(
            t("{{quantity}} extra", { quantity: formatCylinderMap(order.extraLoad.quantity) }),
            orderName(order),
            order.extraLoad.note,
          )}
          actions={<ExtraLoadDialog order={order} request={order.extraLoad} />}
        />
      );
    }

    case "delivery_slot": {
      const order = approval.subject;
      if (!order.requestedSlot) return null;
      const { windowStart, windowEnd } = order.requestedSlot;
      return (
        <QueueRow
          highlight
          title={t("{{name}} asks for a delivery time", { name: refName(order.consumer) })}
          href={`/admin/orders/${order._id}`}
          detail={about(`#${order._id.slice(-6).toUpperCase()}`, `${formatDateTime(windowStart)} – ${formatDateTime(windowEnd)}`)}
          actions={<ConfirmSlotDialog orderId={order._id} requestedSlot={order.requestedSlot} />}
        />
      );
    }

    case "cylinder_problem": {
      const problem = approval.subject;
      return (
        <QueueRow
          highlight
          title={t("{{name}} has a faulty cylinder", { name: refName(problem.customer) })}
          href={`/admin/orders/${problem.order}`}
          detail={about(
            `#${problem.order.slice(-6).toUpperCase()}`,
            t(PROBLEM_LABEL[problem.problem]),
            `${problem.quantity} × ${problem.cylinderType}kg`,
            problem.wish === "money" ? t("Wants the money back") : t("Wants another cylinder"),
          )}
          actions={<ProblemDecision problem={problem} />}
        />
      );
    }

    case "pickup":
      return <PickupApprovalRow request={approval.subject} />;

    case "handover":
      return (
        <QueueRow
          highlight
          title={t("{{agent}} is handing over cash", { agent: approval.subject.agent ? refName(approval.subject.agent) : "" })}
          detail={about(t("Sent {{amount}}", { amount: formatMoney(approval.subject.declaredCash ?? 0) }))}
          actions={
            <Button asChild size="sm">
              <Link href="/admin/day-close" onClick={onNavigate}>
                {t("Collect cash")}
              </Link>
            </Button>
          }
        />
      );
  }
}
