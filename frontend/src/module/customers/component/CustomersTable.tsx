"use client";

import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { formatMoney } from "@/utils/format";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

export function CustomersTable() {
  const { t } = useTranslation();
  const { data, isLoading } = useUsersListApi("consumer");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("Customers")}</h1>
        <CreateTenantUserDialog role="consumer" triggerLabel="Add Customer" dialogTitle="Add a new customer" />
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
                <TableHead>{t("Udhar Balance")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    {t("No customers yet.")}
                  </TableCell>
                </TableRow>
              )}
              {data?.map((customer) => (
                <TableRow key={customer._id}>
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>{customer.phone ?? "—"}</TableCell>
                  <TableCell>
                    {customer.udharBalanceCache ? (
                      <span className="text-destructive">{formatMoney(customer.udharBalanceCache)}</span>
                    ) : (
                      formatMoney(0)
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={customer.isActive ? "default" : "secondary"}>
                      {customer.isActive ? t("Active") : t("Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/admin/customers/${customer._id}`} className="text-sm text-primary hover:underline">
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
