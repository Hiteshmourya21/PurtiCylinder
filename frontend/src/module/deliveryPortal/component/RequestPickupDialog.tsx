"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackageMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryCustomersListApi } from "@/hooks/api/users/useDeliveryCustomersApi";
import { useCreatePickupRequestApi } from "@/hooks/api/pickupRequests/useDeliveryPickupRequestsApi";

// The customer never tracks filled-vs-empty, so an agent can't just take
// cylinders on their own say-so any more — they ask ("request pickup"), the
// customer approves from their own portal, and only then does the transfer
// actually happen (see PickupRequestsService.respond on the backend). The
// request itself is scoped to cylinder TYPE, not a quantity: whatever the
// customer has of that type when they approve is what moves.
export function RequestPickupDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const { data: customers } = useDeliveryCustomersListApi({ limit: 200 });
  const createRequest = useCreatePickupRequestApi();

  const customer = customers?.data.find((c) => c._id === customerId);
  const cylinderTypes = agencyConfig?.businessConfig.cylinderTypes ?? [];

  function toggleType(type: string) {
    setSelectedTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  }

  function reset() {
    setCustomerId("");
    setSelectedTypes([]);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 text-base">
          <PackageMinus className="mr-1 h-4 w-4" /> {t("Request Pickup")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Request cylinder pickup")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Customer")}</Label>
            <Select
              value={customerId}
              onValueChange={(v) => {
                setCustomerId(v);
                setSelectedTypes([]);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("Select a customer")} />
              </SelectTrigger>
              <SelectContent>
                {customers?.data.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    {c.name} {c.phone ? `(${c.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t("The customer will need to approve this before it's collected.")}
            </p>
          </div>

          {customer && (
            <div className="space-y-1.5">
              <Label>{t("Cylinder types to collect")}</Label>
              <div className="space-y-2">
                {cylinderTypes.map((type) => {
                  const atCustomer =
                    (customer.emptyInventory?.[type] ?? 0) + (customer.filledInventory?.[type] ?? 0);
                  const disabled = atCustomer <= 0;
                  return (
                    <label
                      key={type}
                      className={`flex items-center justify-between rounded-md border p-2.5 text-sm ${
                        disabled ? "opacity-50" : "cursor-pointer hover:bg-accent"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          disabled={disabled}
                          checked={selectedTypes.includes(type)}
                          onChange={() => toggleType(type)}
                        />
                        {type}kg
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("{{count}} at customer", { count: atCustomer })}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            disabled={!customerId || selectedTypes.length === 0 || createRequest.isPending}
            onClick={() =>
              createRequest.mutate(
                { customerId, cylinderTypes: selectedTypes },
                {
                  onSuccess: () => {
                    toast.success(t("Pickup request sent — waiting on the customer to approve."));
                    reset();
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Send Request")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
