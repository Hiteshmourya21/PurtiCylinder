"use client";

import { useState } from "react";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CallButton } from "@/components/CallButton";
import { EmptyState } from "@/components/EmptyState";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { RegisterAgencyDialog } from "@/module/platform/agencies/component/CreateAgencyDialog";
import { QueueRow } from "@/module/today/component/QueueRow";
import { formatDateTime } from "@/utils/format";
import type { DemoRequest } from "@/types";
import { DEMO_STATUS, ORDERS_PER_DAY_LABELS } from "../constant/demoRequests";
import { UpdateDemoRequestDialog } from "./UpdateDemoRequestDialog";

// The dialogs belong to the list, not to a row: saving an outcome can move the
// row off this list while the next dialog is still opening.
export function DemoRequestList({ requests, emptyText }: { requests: DemoRequest[]; emptyText: string }) {
  const { t } = useTranslation();
  const [updating, setUpdating] = useState<DemoRequest | null>(null);
  const [registering, setRegistering] = useState<DemoRequest | null>(null);

  return (
    <>
      {requests.length === 0 ? (
        <EmptyState icon={PhoneCall} title={t("Nothing here")} description={emptyText} />
      ) : (
        <ul className="space-y-2.5">
          {requests.map((request) => {
            const status = DEMO_STATUS[request.status];
            const isNew = request.status === "new";
            return (
              <QueueRow
                key={request._id}
                title={request.agencyName}
                highlight={isNew}
                badge={
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", status.className)}>
                    {t(status.label)}
                  </span>
                }
                detail={
                  <>
                    <p className="text-foreground">
                      {request.name} · <span className="tabular-nums">{request.phone}</span>
                    </p>
                    <p>
                      {t("{{range}} orders a day", { range: t(ORDERS_PER_DAY_LABELS[request.ordersPerDay]) })} ·{" "}
                      {request.locale === "hi" ? t("Used the Hindi page") : t("Used the English page")} ·{" "}
                      {formatDateTime(request.requestedAt)}
                    </p>
                    {request.note && <p className="mt-1 text-foreground">{request.note}</p>}
                  </>
                }
                actions={
                  <>
                    <CallButton phone={request.phone} />
                    <Button variant={isNew ? "default" : "outline"} onClick={() => setUpdating(request)}>
                      {t("Update")}
                    </Button>
                  </>
                }
              />
            );
          })}
        </ul>
      )}

      {updating && (
        <UpdateDemoRequestDialog
          key={updating._id}
          request={updating}
          onClose={() => setUpdating(null)}
          onJoined={() => {
            setRegistering(updating);
            setUpdating(null);
          }}
        />
      )}
      {registering && (
        <RegisterAgencyDialog
          key={registering._id}
          open
          onOpenChange={(open) => !open && setRegistering(null)}
          initialAgencyName={registering.agencyName}
          initialAdminName={registering.name}
        />
      )}
    </>
  );
}
