"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { DataTablePagination } from "@/components/DataTablePagination";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDebounce } from "@/hooks/utilities/useDebounce";
import { usePlatformAgenciesListApi } from "@/hooks/api/platform/usePlatformAgenciesApi";
import { formatDate, refName } from "@/utils/format";
import { CreateAgencyDialog } from "./CreateAgencyDialog";

export function AgenciesTable() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "suspended">("all");
  const [page, setPage] = useState(1);
  const limit = 20;
  const debouncedSearch = useDebounce(search, 300);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: status === "all" ? undefined : status,
      page,
      limit,
    }),
    [debouncedSearch, status, page],
  );

  const { data, isLoading, refetch } = usePlatformAgenciesListApi(filters);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Agencies")}
        description={t("Every agency on the platform.")}
        actions={<CreateAgencyDialog />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by agency name..."
          className="w-full sm:w-72"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as "all" | "active" | "suspended");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Status")} className="w-40 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All statuses")}</SelectItem>
            <SelectItem value="active">{t("Active")}</SelectItem>
            <SelectItem value="suspended">{t("Suspended")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={t("No agencies found")}
          description={t("Try adjusting your search or filters, or register a new agency.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Owner")}</TableHead>
                <TableHead>{t("Plan")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Created")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((agency) => (
                <TableRow key={agency._id}>
                  <TableCell className="font-medium">{agency.name}</TableCell>
                  <TableCell label={t("Owner")} className="text-sm text-muted-foreground">{refName(agency.owner)}</TableCell>
                  <TableCell label={t("Plan")}>{refName(agency.plan, t("No plan"))}</TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={agency.subscriptionStatus === "active" ? "default" : "destructive"}>
                      {agency.subscriptionStatus === "active" ? t("Active") : t("Suspended")}
                    </Badge>
                  </TableCell>
                  <TableCell label={t("Created")} className="text-sm text-muted-foreground">{formatDate(agency.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Link href={`/utility/agencies/${agency._id}`} className="text-sm text-link hover:underline">
                      {t("View")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination
            page={data?.page ?? 1}
            limit={data?.limit ?? limit}
            total={data?.total ?? 0}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
