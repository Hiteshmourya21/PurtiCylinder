"use client";

import { useState } from "react";
import type { UseMutationResult } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Choices } from "@/components/Choices";
import { QuantityStepper } from "@/components/QuantityStepper";
import { PROBLEM_LABEL } from "@/constant/cylinderProblem";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { unitPriceOf } from "@/module/orders/util/partialOrder";
import type { CylinderProblemKind, CylinderProblemWish, Order, ReportCylinderProblem } from "@/types";
import { formatMoney } from "@/utils/format";
import { LeakSafety } from "./LeakSafety";

const KINDS = (Object.keys(PROBLEM_LABEL) as CylinderProblemKind[]).map((value) => ({
  value,
  label: PROBLEM_LABEL[value],
}));

/** `available` is what was delivered and not reported yet. The customer and the office both use it. */
export function ReportProblemDialog({
  order,
  available,
  report,
}: {
  order: Order;
  available: Record<string, number>;
  report: Pick<UseMutationResult<unknown, unknown, ReportCylinderProblem>, "mutate" | "isPending">;
}) {
  const { t } = useTranslation();
  const types = Object.keys(available);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<CylinderProblemKind | "">("");
  const [chosenType, setChosenType] = useState(types[0]);
  const [chosenQuantity, setQuantity] = useState(1);
  const [wish, setWish] = useState<CylinderProblemWish>("replacement");
  const [note, setNote] = useState("");

  const cylinderType = available[chosenType] ? chosenType : types[0];
  const quantity = Math.min(chosenQuantity, available[cylinderType] ?? 1);
  const price = unitPriceOf(order, cylinderType);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full text-base">
          {t("Problem with a cylinder")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("What is the problem?")}</DialogTitle>
        </DialogHeader>
        {problem === "leak" && <LeakSafety />}
        <Choices idPrefix="problem" value={problem} onChange={setProblem} options={KINDS} />
        {problem && (
          <>
            {types.length > 1 && (
              <div className="space-y-2">
                <p className="font-medium">{t("Which cylinder?")}</p>
                <Choices
                  idPrefix="problem-type"
                  twoColumns
                  value={cylinderType}
                  onChange={setChosenType}
                  options={types.map((type) => ({ value: type, label: `${type} kg` }))}
                />
              </div>
            )}
            {available[cylinderType] > 1 && (
              <div>
                <p className="font-medium">{t("How many?")}</p>
                <QuantityStepper
                  type={cylinderType}
                  value={quantity}
                  max={available[cylinderType]}
                  onChange={(next) => setQuantity(Math.max(1, next))}
                />
              </div>
            )}
            <div className="space-y-2">
              <p className="font-medium">{t("What do you want?")}</p>
              <Choices
                idPrefix="problem-wish"
                value={wish}
                onChange={setWish}
                options={[
                  { value: "replacement", label: "Another cylinder, free" },
                  ...(price ? [{ value: "money" as const, label: "Money back in my khata" }] : []),
                ]}
              />
              {wish === "money" && price != null && (
                <p className="text-sm text-muted-foreground">
                  {t("{{amount}} is added to the khata when the agent takes the cylinder back.", {
                    amount: formatMoney(price * quantity),
                  })}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="problem-note">{t("Note (optional)")}</Label>
              <Textarea
                id="problem-note"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-16"
              />
            </div>
          </>
        )}
        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={!problem || report.isPending}
            onClick={() =>
              problem &&
              report.mutate(
                { orderId: order._id, cylinderType, quantity, problem, wish, note: note.trim() || undefined },
                {
                  onSuccess: () => {
                    toast.success(t("Problem reported."));
                    setOpen(false);
                    setProblem("");
                    setNote("");
                    setQuantity(1);
                  },
                },
              )
            }
          >
            {t("Send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
