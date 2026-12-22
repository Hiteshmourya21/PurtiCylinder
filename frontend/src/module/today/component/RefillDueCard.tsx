"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useRefillDueApi } from "@/hooks/api/orders/useOrdersApi";
import { formatDate } from "@/utils/format";
import { orderLink } from "@/constant/orderLink";
import { refillReminderMessage } from "@/utils/whatsapp";
import { QueueRow } from "./QueueRow";

const SHOWN = 5;

export function RefillDueCard({ agencyName }: { agencyName?: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useRefillDueApi(SHOWN);

  if (isLoading) return <Skeleton className="h-40 w-full" />;

  const dueLabel = (daysLate: number) => {
    if (daysLate > 0) return t("{{days}} days late", { days: daysLate });
    return daysLate === 0 ? t("Refill due today") : t("Due in {{days}} days", { days: -daysLate });
  };

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>{t("Refill due")}</CardTitle>
        {data && data.total > SHOWN && (
          <span className="text-sm text-muted-foreground">
            {t("First {{shown}} of {{total}}", { shown: SHOWN, total: data.total })}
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
        ) : !data?.data.length ? (
          <p className="text-sm text-muted-foreground">
            {t("Nobody is due right now. A customer can appear here after their third delivery.")}
          </p>
        ) : (
          <ul className="space-y-2">
            {data.data.map(({ customer, lastDeliveredAt, usualGapDays, daysLate }) => (
              <QueueRow
                key={customer._id}
                title={customer.name}
                href={`/admin/customers/${customer._id}`}
                badge={<Badge variant={daysLate > 0 ? "warning" : "outline"}>{dueLabel(daysLate)}</Badge>}
                detail={
                  <>
                    <p>{t("Usually orders every {{days}} days", { days: usualGapDays })}</p>
                    <p>{t("Last delivery {{date}}", { date: formatDate(lastDeliveredAt) })}</p>
                  </>
                }
                actions={
                  customer.phone ? (
                    <WhatsAppButton
                      size="sm"
                      label="Remind on WhatsApp"
                      phone={customer.phone}
                      message={refillReminderMessage(t, { name: customer.name, link: orderLink(), agencyName })}
                    />
                  ) : (
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/admin/customers/${customer._id}`}>{t("Add phone number")}</Link>
                    </Button>
                  )
                }
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
