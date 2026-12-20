"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAuditLogApi } from "@/hooks/api/managerActions/useManagerActionsApi";
import { MANAGER_PERMISSION_LABELS } from "@/module/users/constant/managerPermissions";
import { formatDateTime } from "@/utils/format";
import { EditTenantUserDialog } from "./EditTenantUserDialog";
import type { AuditLogEntryStatus } from "@/types";

const AUDIT_STATUS_VARIANT: Record<AuditLogEntryStatus, "default" | "secondary" | "destructive" | "outline"> = {
  completed: "default",
  pending_approval: "secondary",
  approved: "default",
  rejected: "destructive",
};

const TARGET_LINK: Record<string, (id: string) => string> = {
  order: (id) => `/admin/orders/${id}`,
  user: (id) => `/admin/customers/${id}`,
};

export function ManagerDetail({ managerId }: { managerId: string }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const { data: manager, isLoading } = useUserDetailApi(managerId, { refetchInterval: 15_000 });
  const { data: warehouses } = useWarehousesListApi();
  const { data: auditLog, isLoading: isAuditLoading } = useAuditLogApi(managerId);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!manager) return <p className="text-muted-foreground">{t("Manager not found.")}</p>;

  const warehouseName = warehouses?.find((w) => w._id === manager.warehouse)?.name ?? manager.warehouse ?? "—";
  const grantedPermissions = Object.entries(manager.managerPermissions ?? {}).filter(([, v]) => v?.enabled);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{manager.name}</h1>
          <p className="text-sm text-muted-foreground">
            {manager.email} {manager.phone ? `· ${manager.phone}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{t("Warehouse")}: {warehouseName}</Badge>
          <Badge variant={manager.isActive ? "default" : "secondary"}>
            {manager.isActive ? t("Active") : t("Inactive")}
          </Badge>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            {t("Edit")}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("Permissions Granted")}</CardTitle>
        </CardHeader>
        <CardContent>
          {grantedPermissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No permissions granted yet.")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {grantedPermissions.map(([key, setting]) => (
                <Badge key={key} variant={setting?.requiresApproval ? "secondary" : "outline"}>
                  {t(MANAGER_PERMISSION_LABELS[key as keyof typeof MANAGER_PERMISSION_LABELS]?.label ?? key)}
                  {setting?.requiresApproval ? ` (${t("needs approval")})` : ""}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Audit Trail")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isAuditLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("When")}</TableHead>
                  <TableHead>{t("Action")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead>{t("Decided By")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!auditLog || auditLog.data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      {t("No activity recorded yet.")}
                    </TableCell>
                  </TableRow>
                ) : (
                  auditLog.data.map((entry) => {
                    const link = entry.targetId ? TARGET_LINK[entry.targetType]?.(entry.targetId) : null;
                    return (
                      <TableRow key={entry._id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDateTime(entry.createdAt)}
                        </TableCell>
                        <TableCell className="text-sm">
                          {link ? (
                            <Link href={link} className="hover:underline">
                              {t(entry.summary)}
                            </Link>
                          ) : (
                            t(entry.summary)
                          )}
                        </TableCell>
                        <TableCell label={t("Status")}>
                          <Badge variant={AUDIT_STATUS_VARIANT[entry.status]}>{t(entry.status)}</Badge>
                        </TableCell>
                        <TableCell label={t("Decided By")} className="text-xs text-muted-foreground">
                          {entry.decidedByName ?? "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {editing && (
        <EditTenantUserDialog user={manager} open onOpenChange={setEditing} />
      )}
    </div>
  );
}
