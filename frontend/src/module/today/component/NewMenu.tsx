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

export type NewForm = "order" | "customer" | "agent";

export function NewMenu({ canAddPeople }: { canAddPeople: boolean }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<NewForm | null>(null);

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
      <NewFormDialogs form={form} onFormChange={setForm} canAddPeople={canAddPeople} />
    </>
  );
}

// Beside the menu or search box that opens them, never inside: those unmount
// their items as they close.
export function NewFormDialogs({
  form,
  onFormChange,
  canAddPeople,
}: {
  form: NewForm | null;
  onFormChange: (form: NewForm | null) => void;
  canAddPeople: boolean;
}) {
  const controls = (name: NewForm) => ({
    open: form === name,
    onOpenChange: (open: boolean) => onFormChange(open ? name : null),
  });

  return (
    <>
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
