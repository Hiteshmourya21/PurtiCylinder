"use client";

import { useState } from "react";
import { HandCoins } from "lucide-react";
import { toast } from "sonner";
import { CustomerPicker } from "@/components/CustomerPicker";
import { KhataAmountForm } from "@/components/KhataAmountDialog";
import { upiAccountOf } from "@/components/UpiPayment";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useCollectUdharApi, useDeliveryDebtorsListApi } from "@/hooks/api/users/useDeliveryCustomersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { User } from "@/types";
import { formatMoney } from "@/utils/format";

/** The agent takes udhar money from a customer. Cash adds to the cash they hand over at the end of the day. */
export function CollectUdharDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState<User | null>(null);
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const collect = useCollectUdharApi();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setCustomer(null);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 text-base">
          <HandCoins className="mr-1 h-4 w-4" /> {t("Collect udhar")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Collect udhar from a customer")}</DialogTitle>
          <DialogDescription>{t("The customer gets a message with the amount you enter.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <CustomerPicker
            useCustomers={useDeliveryDebtorsListApi}
            value={customer}
            onChange={setCustomer}
            aside={(row) => <b className="text-destructive tabular-nums">{formatMoney(row.udharBalanceCache ?? 0)}</b>}
          />
          {customer && (
            <KhataAmountForm
              key={customer._id}
              isRepayment
              max={customer.udharBalanceCache}
              upi={upiAccountOf(agencyConfig)}
              isPending={collect.isPending}
              onSubmit={(values) =>
                collect.mutate(
                  { customerId: customer._id, ...values },
                  {
                    onSuccess: () => {
                      toast.success(
                        values.method === "cash"
                          ? t("{{amount}} added to the cash with you.", { amount: formatMoney(values.amount) })
                          : t("Repayment recorded."),
                      );
                      handleOpenChange(false);
                    },
                  },
                )
              }
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
