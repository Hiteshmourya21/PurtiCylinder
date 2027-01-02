"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Upload, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { DataTablePagination } from "@/components/DataTablePagination";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDebounce } from "@/hooks/utilities/useDebounce";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { formatBalance } from "@/utils/khata";
import { InviteCustomerDialog } from "./InviteCustomerDialog";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

export function CustomersTable() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const limit = 20;
  const debouncedSearch = useDebounce(search, 300);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      isActive: activeFilter === "all" ? undefined : activeFilter === "active",
      page,
      limit,
    }),
    [debouncedSearch, activeFilter, page],
  );

  const { data, isLoading, refetch } = useUsersListApi("consumer", filters);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const hasAnalyticsExport = agencyConfig?.features.analyticsExport ?? false;
  const exportUrl = `${API_URLS.users.export()}${buildQuery({ role: "consumer", search: filters.search, isActive: filters.isActive })}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Customers")}
        help={TUTORIALS.admin.customers}
        description={t("Search and manage every customer on your account.")}
        actions={
          <>
            {hasAnalyticsExport && <ExportCsvButton url={exportUrl} filename="customers.csv" />}
            <Button variant="outline" asChild>
              <Link href="/admin/customers/import">
                <Upload className="mr-1 h-4 w-4" /> {t("Import list")}
              </Link>
            </Button>
            <CreateTenantUserDialog role="consumer" triggerLabel="Add Customer" dialogTitle="Add a new customer" />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by name, full phone, or email..."
          className="w-full sm:w-72"
        />
        <Select
          value={activeFilter}
          onValueChange={(v) => {
            setActiveFilter(v as "all" | "active" | "inactive");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Status")} className="w-36 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All statuses")}</SelectItem>
            <SelectItem value="active">{t("Active")}</SelectItem>
            <SelectItem value="inactive">{t("Inactive")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("No customers found")}
          description={t("Try adjusting your search or filters, or add a new customer.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                {hasUdhar && <TableHead>{t("Udhar Balance")}</TableHead>}
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((customer) => (
                <TableRow key={customer._id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/customers/${customer._id}`} className="hover:underline">
                      {customer.name}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Phone")}>{customer.phone ?? "—"}</TableCell>
                  {hasUdhar && (
                    <TableCell label={t("Udhar Balance")}>
                      <span className={(customer.udharBalanceCache ?? 0) > 0 ? "text-destructive" : undefined}>
                        {formatBalance(t, customer.udharBalanceCache ?? 0)}
                      </span>
                    </TableCell>
                  )}
                  <TableCell label={t("Status")}>
                    <Badge variant={customer.isActive ? "default" : "secondary"}>
                      {customer.isActive ? t("Active") : t("Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="space-x-3 text-right">
                    {!customer.legalConsent && <InviteCustomerDialog customer={customer} compact />}
                    <Link href={`/admin/customers/${customer._id}`} className="text-sm text-link hover:underline">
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
