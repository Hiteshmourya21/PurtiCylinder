"use client";

import { useState } from "react";
import { presetToRange } from "@/components/DateRangeFilter";
import { StatementDialog } from "@/components/StatementDialog";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LEDGER_ENTRY_LABEL } from "@/constant/ledger";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useLedgerStatementApi, usePeriodStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { formatMoney, formatDate } from "@/utils/format";
import { formatBalance } from "@/utils/khata";
import type { User } from "@/types";
import { UdharActions } from "./UdharActions";

export function LedgerStatementCard({ customer }: { customer: User }) {
  const { t } = useTranslation();
  const customerId = customer._id;
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const [isSharing, setIsSharing] = useState(false);
  const [range, setRange] = useState(() => presetToRange("30d"));
  const period = usePeriodStatementApi(customerId, range, isSharing);
  const { data, isLoading, refetch } = useLedgerStatementApi(customerId);

  if (!data) return <SectionPending query={{ isLoading, refetch }} />;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t("Udhar Statement")}</CardTitle>
          <p className={`mt-1 font-heading text-2xl font-bold tabular-nums ${data.currentBalance > 0 ? "text-destructive" : data.currentBalance < 0 ? "text-good" : ""}`}>{formatBalance(t, data.currentBalance)}</p>
          <p className="text-sm text-muted-foreground">
            {t("Limit")}: {data.udharLimit != null ? formatMoney(data.udharLimit) : t("Not set")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatementDialog
            query={period}
            range={range}
            onRangeChange={setRange}
            open={isSharing}
            onOpenChange={setIsSharing}
            agencyName={agencyConfig?.agency.name ?? ""}
            customerName={customer.name}
            customerPhone={customer.phone}
          />
          <UdharActions customerId={customerId} />
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Date")}</TableHead>
              <TableHead>{t("Type")}</TableHead>
              <TableHead>{t("Note")}</TableHead>
              <TableHead className="text-right">{t("Amount")}</TableHead>
              <TableHead className="text-right">{t("Balance")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.entries.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  {t("No ledger entries yet.")}
                </TableCell>
              </TableRow>
            )}
            {data.entries.map((entry) => (
              <TableRow key={entry._id}>
                <TableCell>{formatDate(entry.createdAt)}</TableCell>
                <TableCell label={t("Type")}>{t(LEDGER_ENTRY_LABEL[entry.type])}</TableCell>
                <TableCell label={t("Note")} className="text-muted-foreground">{entry.note ?? "—"}</TableCell>
                <TableCell label={t("Amount")} className={`text-right ${entry.amount > 0 ? "text-destructive" : "text-good"}`}>
                  {entry.amount > 0 ? "+" : ""}
                  {formatMoney(entry.amount)}
                </TableCell>
                <TableCell label={t("Balance")} className="text-right">{formatBalance(t, entry.balanceAfter)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
