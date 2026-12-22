"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PeriodStatement } from "@/types";
import type { RequestError } from "@/utils/api/request";
import { printReport } from "@/utils/printReport";
import { DateRangeFilter, type DateRange } from "./DateRangeFilter";
import { ShareImageButton } from "./ShareImageButton";
import { StatementLayout } from "./StatementLayout";

const PAGE_ID = "udhar-statement-page";

/** Each portal loads the statement with its own sign-in, so the caller passes the query. */
export function StatementDialog({
  query,
  range,
  onRangeChange,
  open,
  onOpenChange,
  ...people
}: {
  query: UseQueryResult<PeriodStatement, RequestError>;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agencyName: string;
  customerName: string;
  customerPhone?: string;
}) {
  const { t, tError } = useTranslation();
  const { data, isError, error, refetch } = query;
  const page = data && <StatementLayout statement={data} range={range} {...people} />;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileText className="mr-1 h-4 w-4" /> {t("Share statement")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("Udhar Statement")}</DialogTitle>
        </DialogHeader>
        <DateRangeFilter onChange={onRangeChange} />
        {isError ? (
          <div className="space-y-3">
            <p className="text-destructive">{tError(error)}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {t("Try again")}
            </Button>
          </div>
        ) : !page ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            <div id={PAGE_ID} className="max-h-[50vh] overflow-auto rounded border">
              {page}
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => printReport(PAGE_ID, t("Udhar Statement"))}>
                <Printer className="mr-1 h-4 w-4" /> {t("Print / Save as PDF")}
              </Button>
              <ShareImageButton filename={`statement-${range.from}-${range.to}`}>{page}</ShareImageButton>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
