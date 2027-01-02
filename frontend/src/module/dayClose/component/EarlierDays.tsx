"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DataTablePagination } from "@/components/DataTablePagination";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useBusinessDaysApi, useCloseDayApi, useHandoversApi } from "@/hooks/api/dayClose/useDayCloseApi";
import { formatCylinderMap, formatDate, formatMoney, refName } from "@/utils/format";
import type { AgentHandover } from "@/types";
import { CashMatchBadge } from "./CashMatch";

const LIMIT = 10;

export function EarlierDays({ today }: { today: string }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useBusinessDaysApi(page, LIMIT);
  const closeDay = useCloseDayApi();

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (!data) return <p role="alert">{t("Earlier days could not be loaded.")}</p>;
  if (data.total === 0) return null;

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b">
        <CardTitle>{t("All days")}</CardTitle>
      </CardHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("Day")}</TableHead>
            <TableHead className="text-right">{t("Expected cash")}</TableHead>
            <TableHead className="text-right">{t("Received")}</TableHead>
            <TableHead>{t("Difference")}</TableHead>
            <TableHead>{t("Status")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("Actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.data.map((day) => (
            <TableRow key={day._id}>
              <TableCell className="font-medium">{formatDate(day.date)}</TableCell>
              <TableCell label={t("Expected cash")} className="text-right tabular-nums">
                {formatMoney(day.expectedCash)}
              </TableCell>
              <TableCell label={t("Received")} className="text-right tabular-nums">
                {formatMoney(day.countedCash)}
              </TableCell>
              <TableCell label={t("Difference")}>
                <CashMatchBadge counted={day.countedCash} expected={day.expectedCash} />
              </TableCell>
              <TableCell label={t("Status")}>
                {day.closedAt ? <Badge variant="secondary">{t("Closed")}</Badge> : <Badge variant="outline">{t("Not closed")}</Badge>}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2 max-md:pt-1 max-md:*:flex-1">
                  {day.handovers > 0 && <DayDialog date={day.date} />}
                  {!day.closedAt && day.date < today && (
                    <ConfirmDialog
                      destructive={false}
                      trigger={
                        <Button variant="outline" size="sm">
                          {t("Close")}
                        </Button>
                      }
                      title={t("Close {{date}}?", { date: formatDate(day.date) })}
                      description={t("Nothing more can be collected on this day. This cannot be undone.")}
                      confirmLabel={t("Close the day")}
                      isPending={closeDay.isPending}
                      onConfirm={(close) =>
                        closeDay.mutate(
                          { date: day.date },
                          {
                            onSuccess: () => {
                              toast.success(t("Day closed."));
                              close();
                            },
                          },
                        )
                      }
                    />
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {data.total > LIMIT && <DataTablePagination page={page} limit={LIMIT} total={data.total} onPageChange={setPage} />}
    </Card>
  );
}

function DayDialog({ date }: { date: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useHandoversApi(date, open);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t("View")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Received on {{date}}", { date: formatDate(date) })}</DialogTitle>
        </DialogHeader>
        {isLoading && <Skeleton className="h-24 w-full" />}
        {isError && <p role="alert">{t("Could not load this. Try again.")}</p>}
        <ul className="divide-y">
          {data?.map((handover) => (
            <HandoverLine key={handover._id} handover={handover} title={refName(handover.agent)} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** One settled handover, as a list item. */
export function HandoverLine({ handover, title }: { handover: AgentHandover; title: string }) {
  const { t } = useTranslation();
  const counted = handover.countedCash ?? 0;
  const empties = formatCylinderMap(handover.empties);

  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">
          {t("Received {{counted}} of {{expected}}", {
            counted: formatMoney(counted),
            expected: formatMoney(handover.expectedCash),
          })}
        </p>
        {handover.reason && <p className="break-words text-muted-foreground">{handover.reason}</p>}
        {empties !== "—" && <p className="text-muted-foreground">{t("Empties: {{quantity}}", { quantity: empties })}</p>}
      </div>
      <CashMatchBadge counted={counted} expected={handover.expectedCash} />
    </li>
  );
}
