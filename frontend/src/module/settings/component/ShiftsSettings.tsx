"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useShiftsListApi,
  useCreateShiftApi,
  useDeleteShiftApi,
  useSetShiftActiveApi,
} from "@/hooks/api/attendance/useAttendanceApi";

// Managing Pro — shift definitions an admin assigns delivery agents to (see
// AttendanceHistoryCard's shift selector). Late/absent classification only
// ever applies to an agent with a shift assigned; no shift means "never
// classified", not an error.
export function ShiftsSettings() {
  const { t } = useTranslation();
  const { data: shifts, isLoading } = useShiftsListApi();
  const createShift = useCreateShiftApi();
  const deleteShift = useDeleteShiftApi();
  const setShiftActive = useSetShiftActiveApi();

  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [graceMinutes, setGraceMinutes] = useState("15");

  function handleCreate() {
    if (!name.trim()) {
      toast.error(t("Enter a shift name."));
      return;
    }
    createShift.mutate(
      { name: name.trim(), startTime, endTime, graceMinutes: Number(graceMinutes) || 0 },
      { onSuccess: () => { toast.success(t("Shift created.")); setName(""); } },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Shifts")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : shifts && shifts.length > 0 ? (
          <div className="space-y-2">
            {shifts.map((shift) => (
              <div key={shift._id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <div>
                  <p className="font-medium">
                    {shift.name}
                    {!shift.isActive && <span className="ml-2 text-xs text-muted-foreground">({t("disabled")})</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {shift.startTime}–{shift.endTime} · {t("{{minutes}} min grace", { minutes: shift.graceMinutes })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={shift.isActive}
                    onCheckedChange={(checked) =>
                      setShiftActive.mutate(
                        { id: shift._id, isActive: checked },
                        {
                          onSuccess: () =>
                            toast.success(checked ? t("Shift enabled.") : t("Shift disabled — historical attendance is unaffected.")),
                        },
                      )
                    }
                    aria-label={t("Enable shift")}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      deleteShift.mutate({ id: shift._id }, { onSuccess: () => toast.success(t("Shift removed.")) })
                    }
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={t("Remove shift")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("No shifts defined yet.")}</p>
        )}

        <div className="grid items-end gap-3 border-t pt-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="shift-name">{t("Name")}</Label>
            <Input id="shift-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Morning Shift")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-start">{t("Start Time")}</Label>
            <Input id="shift-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-end">{t("End Time")}</Label>
            <Input id="shift-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-grace">{t("Grace (min)")}</Label>
            <Input
              id="shift-grace"
              type="number"
              min={0}
              value={graceMinutes}
              onChange={(e) => setGraceMinutes(e.target.value)}
            />
          </div>
        </div>
        <Button onClick={handleCreate} disabled={createShift.isPending}>
          {t("Add Shift")}
        </Button>
      </CardContent>
    </Card>
  );
}
