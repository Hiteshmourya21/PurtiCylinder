"use client";

import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTablePagination } from "@/components/DataTablePagination";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDemoRequestsApi } from "@/hooks/api/platform/useDemoRequestsApi";
import { DemoRequestList } from "./DemoRequestList";

const TABS = [
  { value: "open", label: "Open", empty: "New requests from the website and the app appear here." },
  { value: "joined", label: "Joined", empty: "Requests you mark as joined appear here." },
  { value: "not_interested", label: "Not interested", empty: "Requests you close appear here." },
] as const;

type TabValue = (typeof TABS)[number]["value"];

export function DemoRequestsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabValue>("open");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useDemoRequestsApi({ status: tab, page, limit: 20 });

  return (
    <div className="space-y-4">
      <PageHeader title={t("Demo requests")} description={t("Call each person, then record what happened.")} />

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as TabValue);
          setPage(1);
        }}
      >
        <TabsList>
          {TABS.map((item) => (
            <TabsTrigger key={item.value} value={item.value} aria-controls={undefined}>
              {t(item.label)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isError ? (
        <p className="text-sm text-destructive">{t("Could not load demo requests. Try again.")}</p>
      ) : isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <DemoRequestList
            key={tab}
            requests={data.data}
            emptyText={t(TABS.find((item) => item.value === tab)?.empty ?? "")}
          />
          {data.total > data.limit && (
            <DataTablePagination page={data.page} limit={data.limit} total={data.total} onPageChange={setPage} />
          )}
        </>
      )}
    </div>
  );
}
