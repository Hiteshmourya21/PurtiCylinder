"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { DateRangeFilter, presetToRange } from "@/components/DateRangeFilter";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMoneyHistoryApi, type MoneyHistoryFilters } from "@/hooks/api/moneyHistory/useMoneyHistoryApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { MoneyHistoryItem } from "./MoneyHistoryItem";

const EVERYONE = "everyone";

export function MoneyHistory() {
  const { t, tError } = useTranslation();
  const [range, setRange] = useState(() => presetToRange("30d"));
  const [person, setPerson] = useState(EVERYONE);
  // One entry for each page behind this one.
  const [passed, setPassed] = useState<NonNullable<MoneyHistoryFilters["after"]>[]>([]);
  const agents = useUsersListApi("delivery_agent", { limit: 100 });
  const managers = useUsersListApi("manager", { limit: 100 });
  const { data, isError, error, refetch } = useMoneyHistoryApi({
    range,
    personId: person === EVERYONE ? undefined : person,
    after: passed.at(-1),
  });
  const last = data?.data.at(-1);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Money history")}
        description={t("Payments, udhar, cash counts and completed orders, with who did it.")}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={person}
          onValueChange={(value) => {
            setPerson(value);
            setPassed([]);
          }}
        >
          <SelectTrigger aria-label={t("Done by")} className="w-52 max-md:min-w-36 max-md:flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={EVERYONE}>{t("Everyone")}</SelectItem>
            {[...(agents.data?.data ?? []), ...(managers.data?.data ?? [])].map((user) => (
              <SelectItem key={user._id} value={user._id}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateRangeFilter
          onChange={(next) => {
            setRange(next);
            setPassed([]);
          }}
        />
      </div>

      {isError && !data ? (
        <div role="alert" className="space-y-3">
          <p className="text-destructive">{tError(error)}</p>
          <Button variant="outline" onClick={() => refetch()}>
            {t("Try again")}
          </Button>
        </div>
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : data.data.length === 0 ? (
        <EmptyState
          icon={History}
          title={t("Nothing happened with money in these dates")}
          description={t("Try a different filter or date range.")}
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.data.map((row) => (
            <MoneyHistoryItem key={row._id} row={row} />
          ))}
        </ul>
      )}

      {(passed.length > 0 || data?.hasMore) && (
        <div className="flex justify-between gap-2">
          <Button variant="outline" disabled={passed.length === 0} onClick={() => setPassed(passed.slice(0, -1))}>
            {t("Newer")}
          </Button>
          <Button
            variant="outline"
            disabled={!data?.hasMore || !last}
            onClick={() => last && setPassed([...passed, { at: last.at, id: last._id }])}
          >
            {t("Older")}
          </Button>
        </div>
      )}
    </div>
  );
}
