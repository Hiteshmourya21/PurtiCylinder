"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CallButton } from "@/components/CallButton";
import { NavigateButton } from "@/components/NavigateButton";
import { PROBLEM_LABEL } from "@/constant/cylinderProblem";
import {
  useCompleteCylinderProblemApi,
  useDeliveryCylinderProblemsApi,
  useLoadForProblemApi,
} from "@/hooks/api/cylinderProblems/useDeliveryCylinderProblemsApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { spareFilled } from "@/module/deliveryPortal/util/agentRun";
import type { CylinderProblem, GeoPoint, Order } from "@/types";
import { refField, refName } from "@/utils/format";

/** Faulty cylinders this agent takes back, above the deliveries. */
export function AgentVisits({ myOrders }: { myOrders: Order[] }) {
  const { t } = useTranslation();
  const { data } = useDeliveryCylinderProblemsApi();
  const { data: self } = useDeliverySelfApi();
  if (!data || data.data.length === 0) return null;
  const spare = spareFilled(self?.filledInventory ?? {}, myOrders);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Faulty cylinders to take back")}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y">
        {data.data.map((problem) => (
          <Visit key={problem._id} problem={problem} missing={problem.quantity - (spare[problem.cylinderType] ?? 0)} />
        ))}
      </CardContent>
    </Card>
  );
}

function Visit({ problem, missing }: { problem: CylinderProblem; missing: number }) {
  const { t } = useTranslation();
  const load = useLoadForProblemApi();
  const phone = refField<string>(problem.customer, "phone");
  const address = refField<string>(problem.customer, "address");
  const mustLoad = problem.wish === "replacement" && missing > 0;

  return (
    <div className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="text-xl font-bold">{refName(problem.customer)}</p>
        {address && <p className="text-muted-foreground">{address}</p>}
        <p className="mt-1 font-medium">
          {problem.quantity} × {problem.cylinderType} kg · {t(PROBLEM_LABEL[problem.problem])}
        </p>
        <p className="text-muted-foreground">
          {problem.wish === "money"
            ? t("Only take it back. Give nothing and collect nothing.")
            : t("Take it back and give a filled one. Collect nothing.")}
        </p>
        {problem.note && <p>{problem.note}</p>}
      </div>
      <div className="flex gap-2 *:flex-1">
        {phone && <CallButton phone={phone} />}
        <NavigateButton destination={refField<GeoPoint>(problem.customer, "location")} />
      </div>
      {mustLoad ? (
        <Button
          className="h-12 w-full text-base"
          disabled={load.isPending}
          onClick={() =>
            load.mutate({ id: problem._id }, { onSuccess: () => toast.success(t("Loaded on your truck.")) })
          }
        >
          {t("Load {{quantity}} from the godown", { quantity: `${missing} × ${problem.cylinderType} kg` })}
        </Button>
      ) : (
        <FinishVisit problem={problem} />
      )}
    </div>
  );
}

function FinishVisit({ problem }: { problem: CylinderProblem }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const complete = useCompleteCylinderProblemApi();
  const label = problem.wish === "money" ? t("Take cylinder back") : t("Replace cylinder");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-12 w-full text-base">{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="visit-otp">{t("Ask the customer for the OTP")}</Label>
          <Input
            id="visit-otp"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            className="h-14 text-center text-2xl font-bold tracking-widest"
          />
        </div>
        <p className="text-muted-foreground">
          {t("Mark the faulty cylinder and keep it apart. Return it from My Truck.")}
        </p>
        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={otp.length < 4 || complete.isPending}
            onClick={() =>
              complete.mutate(
                { id: problem._id, otp },
                {
                  onSuccess: () => {
                    toast.success(t("Done. The faulty cylinder is on your truck."));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
