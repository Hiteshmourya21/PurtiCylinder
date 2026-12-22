"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Lock, UserCog } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { CreateManagerDialog } from "./CreateManagerDialog";
import { EditTenantUserDialog } from "./EditTenantUserDialog";
import { MANAGER_PERMISSION_KEYS, type User } from "@/types";

export function ManagersTable() {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<User | null>(null);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const { data, isLoading, refetch } = useUsersListApi("manager", { limit: 200 });
  const { data: warehouses } = useWarehousesListApi();

  const warehouseNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of warehouses ?? []) map.set(w._id, w.name);
    return map;
  }, [warehouses]);

  const permissionCount = (manager: User) =>
    Object.values(manager.managerPermissions ?? {}).filter((p) => p.enabled).length;

  if (agencyConfig && !hasManagingPro) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("Warehouse Managers")} />
        <EmptyState
          icon={Lock}
          title={t("Managing Pro isn't enabled for your agency")}
          description={t("Ask your platform administrator to add the Managing Pro add-on.")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Warehouse Managers")}
        description={t("Warehouse-scoped staff with configurable, admin-granted permissions.")}
        actions={<CreateManagerDialog />}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title={t("No managers yet")}
          description={t("Add a warehouse manager and choose which actions they're allowed to take.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                <TableHead>{t("Warehouse")}</TableHead>
                <TableHead>{t("Permissions Granted")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((manager) => (
                <TableRow key={manager._id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/managers/${manager._id}`} className="hover:underline">
                      {manager.name}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Phone")}>{manager.phone ?? "—"}</TableCell>
                  <TableCell label={t("Warehouse")} className="text-sm text-muted-foreground">
                    {manager.warehouse ? (warehouseNames.get(manager.warehouse) ?? manager.warehouse) : "—"}
                  </TableCell>
                  <TableCell label={t("Permissions Granted")}>
                    <Badge variant="secondary">
                      {t("{{count}} of {{total}}", { count: permissionCount(manager), total: MANAGER_PERMISSION_KEYS.length })}
                    </Badge>
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={manager.isActive ? "default" : "secondary"}>
                      {manager.isActive ? t("Active") : t("Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      className="text-sm text-link hover:underline"
                      onClick={() => setEditing(manager)}
                    >
                      {t("Edit")}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <EditTenantUserDialog
          key={editing._id}
          user={editing}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </div>
  );
}
