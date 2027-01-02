"use client";

import { useState } from "react";
import { Lock, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { presetToRange } from "@/components/DateRangeFilter";
import { StatementDialog } from "@/components/StatementDialog";
import { upiAccountOf } from "@/components/UpiPayment";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserLedgerStatementApi, useUserPeriodStatementApi } from "@/hooks/api/ledger/useUserLedgerApi";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "@/utils/format";
import { formatBalance, ledgerEntryTitle } from "@/utils/khata";
import { PayUdharCard } from "./PayUdharCard";

export function UdharStatement() {
  const { t } = useTranslation();
  const { data: self } = useUserSelfApi();
  const { data, isError, refetch } = useUserLedgerStatementApi(self?._id);
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const [isSharing, setIsSharing] = useState(false);
  const [range, setRange] = useState(() => presetToRange("30d"));
  const period = useUserPeriodStatementApi(self?._id ?? "", range, isSharing && !!self);
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const upi = upiAccountOf(agencyConfig);

  return (
    <div className="space-y-4">
      <PageHeader title={t("Udhar & Payments")} help={TUTORIALS.user.udhar} description={t("Your credit balance and payment history.")} />

      {agencyConfig && !hasUdhar && !((self?.udharBalanceCache ?? 0) < 0) ? (
        <EmptyState
          icon={Lock}
          title={t("Udhar isn't available for your account")}
          description={t("Your agency hasn't enabled udhar management.")}
        />
      ) : isError && !data ? (
        <EmptyState
          icon={Wallet}
          title={t("Could not load your udhar")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <BalanceCard balance={data.currentBalance} limit={data.udharLimit} />
          {upi && data.currentBalance > 0 && <PayUdharCard {...upi} balance={data.currentBalance} />}
          <Card className={data.entries.length > 0 ? "pb-0" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{t("Entries")}</CardTitle>
              <StatementDialog
                query={period}
                range={range}
                onRangeChange={setRange}
                open={isSharing}
                onOpenChange={setIsSharing}
                agencyName={agencyConfig?.agency.name ?? ""}
                customerName={self?.name ?? ""}
                customerPhone={self?.phone}
              />
            </CardHeader>
            {data.entries.length === 0 ? (
              <CardContent className="text-muted-foreground">{t("No ledger entries yet.")}</CardContent>
            ) : (
              <ul className="divide-y border-t">
                {data.entries.map((entry) => (
                  <li key={entry._id} className="flex items-start justify-between gap-4 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{ledgerEntryTitle(t, entry)}</p>
                      <p className="text-muted-foreground">
                        {formatDate(entry.createdAt)}
                        {entry.note && ` · ${entry.note}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className={cn("font-semibold", entry.amount > 0 ? "text-bad" : "text-good")}>
                        {entry.amount > 0 ? "+" : ""}
                        {formatMoney(entry.amount)}
                      </p>
                      <p className="text-muted-foreground">
                        {t("Balance")} {formatBalance(t, entry.balanceAfter)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function BalanceCard({ balance, limit }: { balance: number; limit: number | null }) {
  const { t } = useTranslation();
  const isOver = limit != null && balance > limit;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div>
          <p className="text-muted-foreground">{t(balance < 0 ? "Advance paid" : "Current balance")}</p>
          <p className={cn("font-heading text-4xl font-extrabold tabular-nums", isOver && "text-bad", balance < 0 && "text-good")}>
            {formatMoney(Math.abs(balance))}
          </p>
          {balance < 0 && (
            <p className="text-muted-foreground">{t("Your agency holds this for you. Your next order uses it.")}</p>
          )}
        </div>
        {limit != null && (
          <>
            <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className={cn("h-full rounded-full", isOver ? "bg-bad" : "bg-primary")}
                style={{ width: `${limit > 0 ? Math.min(100, Math.max(0, (balance / limit) * 100)) : 100}%` }}
              />
            </div>
            <p className="flex justify-between gap-4">
              <span>
                {t("Udhar you can still use")}{" "}
                <b className="tabular-nums">{formatMoney(Math.max(0, limit - balance))}</b>
              </span>
              <span className="text-muted-foreground tabular-nums">
                {t("Limit")} {formatMoney(limit)}
              </span>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
