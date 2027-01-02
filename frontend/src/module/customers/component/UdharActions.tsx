"use client";

import { toast } from "sonner";
import { KhataAmountDialog } from "@/components/KhataAmountDialog";
import { Button } from "@/components/ui/button";
import { useGiveUdharApi, useRecordRepaymentApi } from "@/hooks/api/ledger/useLedgerApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export function UdharActions({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const giveUdhar = useGiveUdharApi(customerId);
  const recordRepayment = useRecordRepaymentApi(customerId);
  const done = (message: string, close: () => void) => ({
    onSuccess: () => {
      toast.success(message);
      close();
    },
  });

  return (
    <div className="flex flex-wrap gap-2">
      <KhataAmountDialog
        trigger={<Button variant="outline">{t("Give Udhar")}</Button>}
        title={t("Give udhar to this customer")}
        isPending={giveUdhar.isPending}
        onSubmit={(values, close) => giveUdhar.mutate(values, done(t("Udhar recorded."), close))}
      />
      <KhataAmountDialog
        isRepayment
        trigger={<Button variant="outline">{t("Record Repayment")}</Button>}
        title={t("Record a repayment")}
        isPending={recordRepayment.isPending}
        onSubmit={(values, close) => recordRepayment.mutate(values, done(t("Repayment recorded."), close))}
      />
    </div>
  );
}
