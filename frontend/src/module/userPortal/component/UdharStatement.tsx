"use client";

import { Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserLedgerStatementApi } from "@/hooks/api/ledger/useUserLedgerApi";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { formatDate, formatMoney } from "@/utils/format";

const ENTRY_TYPE_LABEL: Record<string, string> = {
  udhar_given: "Udhar Given",
  payment_received: "Payment Received",
  order_credit_charge: "Order (Credit)",
  adjustment: "Adjustment",
};

export function UdharStatement() {
  const { t } = useTranslation();
  const { data: self } = useUserSelfApi();
  const { data, isLoading } = useUserLedgerStatementApi(self?._id);
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Udhar & Payments")} description={t("Your credit balance and payment history.")} />

      {agencyConfig && !hasUdhar ? (
        <EmptyState
          icon={Lock}
          title={t("Udhar isn't available for your account")}
          description={t("Your agency hasn't enabled udhar management.")}
        />
      ) : isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("Current balance")}</CardTitle>
            <p className="mt-1 text-2xl font-semibold text-destructive">{formatMoney(data.currentBalance)}</p>
            <p className="text-sm text-muted-foreground">
              {t("Limit")}: {data.udharLimit != null ? formatMoney(data.udharLimit) : t("Not set")}
            </p>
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
                    <TableCell label={t("Type")}>{t(ENTRY_TYPE_LABEL[entry.type] ?? entry.type)}</TableCell>
                    <TableCell label={t("Note")} className="text-muted-foreground">{entry.note ?? "—"}</TableCell>
                    <TableCell label={t("Amount")} className={`text-right ${entry.amount > 0 ? "text-destructive" : "text-good"}`}>
                      {entry.amount > 0 ? "+" : ""}
                      {formatMoney(entry.amount)}
                    </TableCell>
                    <TableCell label={t("Balance")} className="text-right">{formatMoney(entry.balanceAfter)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
