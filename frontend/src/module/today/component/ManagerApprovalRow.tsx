"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useApproveManagerActionApi,
  useRejectManagerActionApi,
  type usePendingManagerActionsApi,
} from "@/hooks/api/managerActions/useManagerActionsApi";
import { MANAGER_PERMISSION_LABELS } from "@/module/users/constant/managerPermissions";
import { formatDateTime } from "@/utils/format";
import { QueueRow } from "./QueueRow";

type ManagerAction = NonNullable<ReturnType<typeof usePendingManagerActionsApi>["data"]>["data"][number];

export function ManagerApprovalRow({ action }: { action: ManagerAction }) {
  const { t } = useTranslation();
  const approve = useApproveManagerActionApi();
  const reject = useRejectManagerActionApi();
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const isBusy = approve.isPending || reject.isPending;

  return (
    <QueueRow
      highlight
      title={t(action.summary)}
      badge={
        <Badge variant="outline">{t(MANAGER_PERMISSION_LABELS[action.permission]?.label ?? action.permission)}</Badge>
      }
      detail={`${t("Requested by")} ${action.managerName} · ${formatDateTime(action.createdAt)}`}
      actions={
        !isRejecting && (
          <>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => setIsRejecting(true)}>
              {t("Reject")}
            </Button>
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() =>
                approve.mutate({ id: action._id }, { onSuccess: () => toast.success(t("Approved.")) })
              }
            >
              {t("Approve")}
            </Button>
          </>
        )
      }
    >
      {isRejecting && (
        <div className="mt-3 space-y-2">
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("Reason (optional)")}
            aria-label={t("Reason (optional)")}
            className="min-h-16"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setIsRejecting(false)}>
              {t("Go back")}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={isBusy}
              onClick={() =>
                reject.mutate(
                  { id: action._id, reason: reason.trim() || undefined },
                  { onSuccess: () => toast.success(t("Request rejected.")) },
                )
              }
            >
              {t("Confirm reject")}
            </Button>
          </div>
        </div>
      )}
    </QueueRow>
  );
}
