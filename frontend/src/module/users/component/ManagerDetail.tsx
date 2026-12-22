"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CallButton } from "@/components/CallButton";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAuditLogApi } from "@/hooks/api/managerActions/useManagerActionsApi";
import { MANAGER_PERMISSION_LABELS } from "@/module/users/constant/managerPermissions";
import { formatDateTime } from "@/utils/format";
import { DeletePersonCard, DeletionNotice } from "@/module/accountDeletion/component/PersonDeletion";
import { EditTenantUserDialog } from "./EditTenantUserDialog";
import type { AuditLogEntryStatus } from "@/types";

const AUDIT_STATUS_VARIANT: Record<AuditLogEntryStatus, "default" | "secondary" | "destructive" | "outline"> = {
  completed: "default",
  pending_approval: "secondary",
  approved: "default",
  rejected: "destructive",
};

const AUDIT_STATUS_LABEL: Record<AuditLogEntryStatus, string> = {
  completed: "Done",
  pending_approval: "Waiting for approval",
  approved: "Approved",
  rejected: "Rejected",
};

const TARGET_LINK: Record<string, (id: string) => string> = {
  order: (id) => `/admin/orders/${id}`,
  user: (id) => `/admin/customers/${id}`,
};

export function ManagerDetail({ managerId }: { managerId: string }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const { data: manager, isLoading, error, refetch } = useUserDetailApi(managerId, { refetchInterval: 15_000 });
  const { data: warehouses } = useWarehousesListApi();
  const { data: auditLog, isLoading: isAuditLoading } = useAuditLogApi(managerId);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!manager) return <LoadError error={error} notFound={t("Manager not found.")} onRetry={refetch} />;

  const warehouseName = warehouses?.find((w) => w._id === manager.warehouse)?.name ?? manager.warehouse ?? "—";
  const grantedPermissions = Object.entries(manager.managerPermissions ?? {}).filter(([, v]) => v?.enabled);

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ href: "/admin/managers", label: t("Back to managers") }}
        title={manager.name}
        description={[warehouseName, manager.phone, !manager.deletedAt && manager.email].filter(Boolean).join(" · ")}
        actions={
          <>
            <Badge variant={manager.isActive ? "default" : "secondary"}>
              {manager.isActive ? t("Active") : t("Inactive")}
            </Badge>
            {manager.phone && <CallButton phone={manager.phone} />}
            {!manager.deletedAt && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                {t("Edit")}
              </Button>
            )}
          </>
        }
      />

      <DeletionNotice user={manager} />

      <Card>
        <CardHeader>
          <CardTitle>{t("Permissions Granted")}</CardTitle>
        </CardHeader>
        <CardContent>
          {grantedPermissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No permissions granted yet.")}</p>
          ) : (
            <ul className="grid gap-x-8 md:grid-cols-2">
              {grantedPermissions.map(([key, setting]) => (
                <li key={key} className="flex items-center justify-between gap-3 border-b py-3">
                  <span>{t(MANAGER_PERMISSION_LABELS[key as keyof typeof MANAGER_PERMISSION_LABELS]?.label ?? key)}</span>
                  <Badge variant={setting?.requiresApproval ? "secondary" : "outline"}>
                    {setting?.requiresApproval ? t("Needs your approval") : t("No approval needed")}
                  </Badge>
                </li>
              ))}
            </ul>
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
                          <Badge variant={AUDIT_STATUS_VARIANT[entry.status]}>{t(AUDIT_STATUS_LABEL[entry.status])}</Badge>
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

      <DeletePersonCard user={manager} />

      {editing && (
        <EditTenantUserDialog user={manager} open onOpenChange={setEditing} />
      )}
    </div>
  );
}
