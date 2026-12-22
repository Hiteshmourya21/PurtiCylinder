"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Truck } from "lucide-react";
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
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { formatCylinderMap } from "@/utils/format";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

export function DeliveryAgentsTable() {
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

  // Poll so an agent flipping their own availability/location shows up here
  // without a manual refresh — this list is effectively a live ops view.
  const { data, isLoading, refetch } = useUsersListApi("delivery_agent", filters, { refetchInterval: 15_000 });

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Delivery Agents")}
        description={t("Search and manage your delivery workforce.")}
        actions={
          <CreateTenantUserDialog
            role="delivery_agent"
            triggerLabel="Add Delivery Agent"
            dialogTitle="Add a new delivery agent"
          />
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
          icon={Truck}
          title={t("No delivery agents found")}
          description={t("Try adjusting your search or filters, or add a new agent.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                <TableHead>{t("Truck Inventory")}</TableHead>
                <TableHead>{t("Availability")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((agent) => (
                <TableRow key={agent._id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/delivery-agents/${agent._id}`} className="hover:underline">
                      {agent.name}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Phone")}>{agent.phone ?? "—"}</TableCell>
                  <TableCell label={t("Truck Inventory")} className="text-sm text-muted-foreground">
                    {formatCylinderMap(agent.filledInventory)}
                  </TableCell>
                  <TableCell label={t("Availability")}>
                    <Badge variant={agent.isAvailable === false ? "secondary" : "outline"}>
                      {agent.isAvailable === false ? t("On delivery") : t("Available")}
                    </Badge>
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={agent.isActive ? "default" : "secondary"}>
                      {agent.isActive ? t("Active") : t("Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/admin/delivery-agents/${agent._id}`}
                      className="text-sm text-link hover:underline"
                    >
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
