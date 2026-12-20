"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAccountDeletionsApi } from "@/hooks/api/platform/useAccountDeletionsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { QueueRow } from "@/module/today/component/QueueRow";
import type { Role } from "@/types";
import { formatDate } from "@/utils/format";
import { CompleteDeletionDialog } from "./CompleteDeletionDialog";

const ROLE_LABEL: Partial<Record<Role, string>> = {
  admin: "Agency owner",
  manager: "Manager",
  delivery_agent: "Delivery Agent",
  consumer: "Customer",
};

// Shown only while someone waits, so the overview stays short.
export function AccountDeletionsCard() {
  const { t } = useTranslation();
  const { data, isError } = useAccountDeletionsApi();
  if (!isError && !data?.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Account deletion requests")}</CardTitle>
        <CardDescription>
          {t("Owners wait for you. Others finish by themselves once everything is settled.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!data ? (
          <p className="text-sm text-destructive">{t("Could not load this. Try again.")}</p>
        ) : (
          <ul className="space-y-2.5">
            {data.map((request) => (
              <QueueRow
                key={request._id}
                title={request.user.name}
                href={`/utility/agencies/${request.agency._id}`}
                highlight={request.closesAgency}
                badge={
                  <Badge variant="outline">
                    {t(request.closesAgency ? "Agency owner" : (ROLE_LABEL[request.role] ?? request.role))}
                  </Badge>
                }
                detail={`${request.agency.name} · ${t("Asked on {{date}}", { date: formatDate(request.requestedAt) })}`}
                actions={<CompleteDeletionDialog request={request} />}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
