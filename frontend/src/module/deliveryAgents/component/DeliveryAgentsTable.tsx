"use client";

import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { formatCylinderMap } from "@/utils/format";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

export function DeliveryAgentsTable() {
  const { t } = useTranslation();
  const { data, isLoading } = useUsersListApi("delivery_agent");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("Delivery Agents")}</h1>
        <CreateTenantUserDialog
          role="delivery_agent"
          triggerLabel="Add Delivery Agent"
          dialogTitle="Add a new delivery agent"
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                <TableHead>{t("Truck Inventory")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    {t("No delivery agents yet.")}
                  </TableCell>
                </TableRow>
              )}
              {data?.map((agent) => (
                <TableRow key={agent._id}>
                  <TableCell className="font-medium">{agent.name}</TableCell>
                  <TableCell>{agent.phone ?? "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatCylinderMap(agent.filledInventory)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={agent.isActive ? "default" : "secondary"}>
                      {agent.isActive ? t("Active") : t("Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/admin/delivery-agents/${agent._id}`}
                      className="text-sm text-primary hover:underline"
                    >
                      {t("View")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
