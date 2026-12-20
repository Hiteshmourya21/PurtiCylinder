"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { PlaceOrderDialog } from "@/module/orders/component/PlaceOrderDialog";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";

type Form = "order" | "customer" | "agent";

// The dialogs sit outside the menu: the menu unmounts its items as it closes.
export function NewMenu({ canAddPeople }: { canAddPeople: boolean }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<Form | null>(null);
  const controls = (name: Form) => ({
    open: form === name,
    onOpenChange: (open: boolean) => setForm(open ? name : null),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>
            <Plus className="h-4 w-4" /> {t("New")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48 *:min-h-11 md:*:min-h-9">
          <DropdownMenuItem onSelect={() => setForm("order")}>{t("Order")}</DropdownMenuItem>
          {canAddPeople && (
            <>
              <DropdownMenuItem onSelect={() => setForm("customer")}>{t("Customer")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setForm("agent")}>{t("Delivery agent")}</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <PlaceOrderDialog {...controls("order")} />
      {canAddPeople && (
        <>
          <CreateTenantUserDialog
            role="consumer"
            triggerLabel="Add Customer"
            dialogTitle="Add a new customer"
            {...controls("customer")}
          />
          <CreateTenantUserDialog
            role="delivery_agent"
            triggerLabel="Add Delivery Agent"
            dialogTitle="Add a new delivery agent"
            {...controls("agent")}
          />
        </>
      )}
    </>
  );
}
