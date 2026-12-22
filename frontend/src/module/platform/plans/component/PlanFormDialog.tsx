"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreatePlanApi, useUpdatePlanApi, type PlanFieldsPayload } from "@/hooks/api/platform/usePlansApi";
import type { Plan } from "@/types";
import { planToFields } from "../util/planToFields";
import { PlanFieldsForm } from "./PlanFieldsForm";

const EMPTY_VALUES: PlanFieldsPayload = {
  name: "",
  slug: "",
  limits: {},
  features: {},
  billingPeriod: "monthly",
  price: 0,
  maintenancePrice: 0,
  isDefault: false,
  isActive: true,
};

export function PlanFormDialog({ plan }: { plan?: Plan }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<PlanFieldsPayload>(plan ? planToFields(plan) : EMPTY_VALUES);
  const createPlan = useCreatePlanApi();
  const updatePlan = useUpdatePlanApi();
  const isPending = createPlan.isPending || updatePlan.isPending;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setValues(plan ? planToFields(plan) : EMPTY_VALUES);
  }

  function handleSave() {
    if (!values.name.trim() || !values.slug.trim()) {
      toast.error(t("Name and slug are required."));
      return;
    }
    if (plan) {
      updatePlan.mutate(
        { id: plan._id, ...values },
        { onSuccess: () => { toast.success(t("Plan updated.")); setOpen(false); } },
      );
    } else {
      createPlan.mutate(values, {
        onSuccess: () => {
          toast.success(t("Plan created."));
          setOpen(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {plan ? (
          <Button variant="outline" size="sm">
            <Pencil className="mr-1 h-4 w-4" /> {t("Edit")}
          </Button>
        ) : (
          <Button>
            <Plus className="mr-1 h-4 w-4" /> {t("Create Plan")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{plan ? t("Edit Plan") : t("Create Plan")}</DialogTitle>
        </DialogHeader>
        <PlanFieldsForm values={values} onChange={setValues} disableSlug={!!plan} />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={values.isPublic ?? false}
            onCheckedChange={(checked) => setValues({ ...values, isPublic: checked === true })}
          />
          {t("Show on the website")}
        </label>
        <DialogFooter>
          <Button onClick={handleSave} disabled={isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
