"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { formatMoney } from "@/utils/format";
import { udharReminderMessage } from "@/utils/whatsapp";
import { QueueRow } from "./QueueRow";

const SHOWN = 5;

// Not part of the queue above it: a balance stays until it is paid, so the
// queue could never reach "All clear".
export function UdharRemindersCard({ agencyName }: { agencyName?: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useUsersListApi("consumer", { owesUdhar: true, limit: SHOWN });

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (!isError && !data?.data.length) return null;

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>{t("Udhar reminders")}</CardTitle>
        {data && data.total > SHOWN && (
          <span className="text-sm text-muted-foreground">
            {t("Highest {{shown}} of {{total}}", { shown: SHOWN, total: data.total })}
          </span>
        )}
      </CardHeader>
      <CardContent>
        {isError && !data ? (
          <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
            <p className="text-muted-foreground">{t("Could not load this. Try again.")}</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              {t("Try again")}
            </Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {data?.data.map((customer) => {
              const balance = customer.udharBalanceCache ?? 0;
              return (
                <QueueRow
                  key={customer._id}
                  title={customer.name}
                  href={`/admin/customers/${customer._id}`}
                  detail={formatMoney(balance)}
                  actions={
                    <>
                      <WhatsAppButton
                        size="sm"
                        label="Remind on WhatsApp"
                        phone={customer.phone}
                        message={udharReminderMessage(t, { name: customer.name, balance, agencyName })}
                      />
                      {!customer.phone && (
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/admin/customers/${customer._id}`}>{t("Add phone number")}</Link>
                        </Button>
                      )}
                    </>
                  }
                />
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
