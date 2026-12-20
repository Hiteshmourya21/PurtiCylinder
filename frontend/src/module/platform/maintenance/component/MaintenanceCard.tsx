"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useSetMaintenanceDateApi } from "@/hooks/api/platform/useMaintenanceApi";
import { formatDate, formatMoney } from "@/utils/format";
import { MaintenanceBadge } from "./MaintenanceBadge";
import { MarkPaidButton } from "./MarkPaidButton";

// One agency's yearly maintenance. The date is set by hand for an agency that
// joined before its plan had maintenance.
export function MaintenanceCard({
  agencyId,
  agencyName,
  amount,
  dueAt,
}: {
  agencyId: string;
  agencyName: string;
  amount: number;
  dueAt: string | null;
}) {
  const { t } = useTranslation();
  const [date, setDate] = useState("");
  const setDueDate = useSetMaintenanceDateApi();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {t("Yearly maintenance")}, {formatMoney(amount)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {dueAt ? t("Next due {{date}}", { date: formatDate(dueAt) }) : t("No due date set yet.")}
            {dueAt && <MaintenanceBadge dueAt={dueAt} />}
          </p>
          {dueAt && <MarkPaidButton agencyId={agencyId} agencyName={agencyName} dueAt={dueAt} amount={amount} />}
        </div>
        <div className="space-y-1.5 border-t pt-4">
          <Label htmlFor="maintenance-date">{dueAt ? t("Change the due date") : t("Set the due date")}</Label>
          <div className="flex gap-2">
            <Input id="maintenance-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Button
              variant="outline"
              disabled={!date || setDueDate.isPending}
              onClick={() =>
                setDueDate.mutate(
                  // Local midnight, so the saved day is the day that was picked.
                  { agencyId, dueAt: new Date(`${date}T00:00:00`).toISOString() },
                  {
                    onSuccess: () => {
                      toast.success(t("Due date saved."));
                      setDate("");
                    },
                  },
                )
              }
            >
              {t("Save")}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
