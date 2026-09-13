"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  usePlansListApi,
  usePlanDetailApi,
  useUpdatePlanApi,
  type PlanFieldsPayload,
} from "@/hooks/api/platform/usePlansApi";
import { useAssignPlanApi } from "@/hooks/api/platform/usePlatformAgenciesApi";
import { PlanFieldsForm } from "@/module/platform/plans/component/PlanFieldsForm";
import type { Plan } from "@/types";

function fromPlan(plan: Plan): PlanFieldsPayload {
  return {
    name: plan.name,
    slug: plan.slug,
    limits: plan.limits,
    features: plan.features,
    billingPeriod: plan.billingPeriod,
    price: plan.price,
    isDefault: plan.isDefault,
    isActive: plan.isActive,
  };
}

// Keyed by planId in the parent so switching which plan is assigned remounts
// this with fresh local state instead of needing an effect to resync it.
function PlanEditPanel({ planId }: { planId: string }) {
  const { t } = useTranslation();
  const { data: plan, isLoading } = usePlanDetailApi(planId);
  const [values, setValues] = useState<PlanFieldsPayload | null>(null);
  const updatePlan = useUpdatePlanApi();

  const current = values ?? (plan ? fromPlan(plan) : null);
  if (isLoading || !current) {
    return <p className="text-sm text-muted-foreground">{t("Loading...")}</p>;
  }

  return (
    <div className="space-y-4 border-t pt-4">
      <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
        {t("Editing these fields changes the plan for every agency currently on it.")}
      </p>
      <PlanFieldsForm values={current} onChange={setValues} disableSlug />
      <Button
        onClick={() =>
          updatePlan.mutate(
            { id: planId, ...current },
            { onSuccess: () => toast.success(t("Plan updated.")) },
          )
        }
        disabled={updatePlan.isPending}
      >
        {t("Save Plan Changes")}
      </Button>
    </div>
  );
}

// The critical coupled UX: assigning a plan and editing that plan happen in
// the same panel, not two separate flows — deliberately diverging from the
// usual "assign is a plain dropdown, editing lives on its own page" pattern.
export function PlanAssignmentCard({ agencyId, currentPlanId }: { agencyId: string; currentPlanId: string | null }) {
  const { t } = useTranslation();
  const { data: plans } = usePlansListApi(true);
  const assignPlan = useAssignPlanApi();

  // The select must still show the currently assigned plan even if it's
  // since been deactivated elsewhere — everything else inactive is hidden.
  const assignablePlans = (plans ?? []).filter((p) => p.isActive || p._id === currentPlanId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Plan")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t("Assigned Plan")}</Label>
          <Select
            value={currentPlanId ?? ""}
            onValueChange={(planId) =>
              assignPlan.mutate({ agencyId, planId }, { onSuccess: () => toast.success(t("Plan assigned.")) })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder={t("No plan assigned")} />
            </SelectTrigger>
            <SelectContent>
              {assignablePlans.map((plan) => (
                <SelectItem key={plan._id} value={plan._id}>
                  {plan.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {currentPlanId && <PlanEditPanel key={currentPlanId} planId={currentPlanId} />}
      </CardContent>
    </Card>
  );
}
