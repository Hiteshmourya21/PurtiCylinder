"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardList, PackagePlus, Truck, Wallet, Users, PackageSearch, AlertTriangle } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { PlaceOrderDialog } from "@/module/orders/component/PlaceOrderDialog";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

export function QuickActions() {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Quick Actions")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <PlaceOrderDialog />
        <CreateTenantUserDialog role="consumer" triggerLabel="Add Customer" dialogTitle="Add a new customer" />
        <CreateTenantUserDialog
          role="delivery_agent"
          triggerLabel="Add Delivery Agent"
          dialogTitle="Add a new delivery agent"
        />
        <Button variant="outline" asChild>
          <Link href="/admin/orders?status=pending">
            <ClipboardList className="mr-1 h-4 w-4" /> {t("Assign Delivery")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/customers">
            <Wallet className="mr-1 h-4 w-4" /> {t("Record Payment")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/warehouses">
            <PackagePlus className="mr-1 h-4 w-4" /> {t("Add Inventory")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/orders?status=pending">
            <PackageSearch className="mr-1 h-4 w-4" /> {t("View Pending Orders")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/warehouses">
            <AlertTriangle className="mr-1 h-4 w-4" /> {t("View Low Stock")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/delivery-agents">
            <Truck className="mr-1 h-4 w-4" /> {t("Delivery Agents")}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/customers">
            <Users className="mr-1 h-4 w-4" /> {t("Customers")}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
