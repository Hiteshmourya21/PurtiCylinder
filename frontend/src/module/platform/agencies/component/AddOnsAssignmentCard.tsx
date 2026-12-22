"use client";

import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAddOnsListApi } from "@/hooks/api/platform/useAddOnsApi";
import { useAssignAddOnApi, useRemoveAddOnApi } from "@/hooks/api/platform/usePlatformAgenciesApi";
import { refId, refName } from "@/utils/format";
import type { AgencyActiveAddOn } from "@/types";

export function AddOnsAssignmentCard({
  agencyId,
  activeAddOns,
}: {
  agencyId: string;
  activeAddOns: AgencyActiveAddOn[];
}) {
  const { t } = useTranslation();
  const { data: addOns } = useAddOnsListApi();
  const [selected, setSelected] = useState("");
  const assignAddOn = useAssignAddOnApi();
  const removeAddOn = useRemoveAddOnApi();

  const assignedIds = new Set(activeAddOns.map((entry) => refId(entry.addOn)));
  const assignableAddOns = (addOns ?? []).filter((addOn) => !assignedIds.has(addOn._id));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Add-ons")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {activeAddOns.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No add-ons assigned.")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeAddOns.map((entry) => (
              <Badge key={refId(entry.addOn)} variant="secondary" className="flex items-center gap-1.5 py-1.5 pr-1.5">
                {refName(entry.addOn)}
                <button
                  type="button"
                  onClick={() =>
                    removeAddOn.mutate(
                      { agencyId, addOnId: refId(entry.addOn)! },
                      { onSuccess: () => toast.success(t("Add-on removed.")) },
                    )
                  }
                  className="rounded-full p-0.5 hover:bg-background/50"
                  aria-label="Remove"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1.5">
            <Label>{t("Assign an add-on")}</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger aria-label={t("Assign an add-on")} className="w-full">
                <SelectValue placeholder={t("Select an add-on")} />
              </SelectTrigger>
              <SelectContent>
                {assignableAddOns.map((addOn) => (
                  <SelectItem key={addOn._id} value={addOn._id}>
                    {addOn.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            disabled={!selected || assignAddOn.isPending}
            onClick={() =>
              assignAddOn.mutate(
                { agencyId, addOnId: selected },
                {
                  onSuccess: () => {
                    toast.success(t("Add-on assigned."));
                    setSelected("");
                  },
                },
              )
            }
          >
            {t("Assign")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
