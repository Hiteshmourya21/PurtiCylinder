"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Clock, LogIn, LogOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useDeliveryAttendanceStatusApi,
  useDeliveryClockInApi,
  useDeliveryClockOutApi,
} from "@/hooks/api/attendance/useDeliveryAttendanceApi";
import { captureLocation } from "@/utils/captureLocation";
import { formatRelativeTime } from "@/utils/format";

// Managing Pro — attendance. The day's FIRST session starts automatically
// when the app opens (see DeliveryShell's mount effect / autoClockIn) —
// this card never shows a "Clock In" button for that. A manual "Clock In"
// only appears after the agent has manually clocked out at least once
// today (status.canManuallyClockIn), matching the explicit "reopening
// after manual clock-out requires an explicit Clock In" rule.
export function ClockInOutCard() {
  const { t } = useTranslation();
  const { data: status, isLoading } = useDeliveryAttendanceStatusApi();
  const clockIn = useDeliveryClockInApi();
  const clockOut = useDeliveryClockOutApi();
  const [isCapturing, setIsCapturing] = useState(false);

  async function handleClockIn() {
    setIsCapturing(true);
    const location = await captureLocation();
    setIsCapturing(false);
    clockIn.mutate(location ?? {}, { onSuccess: () => toast.success(t("Clocked in.")) });
  }

  async function handleClockOut() {
    setIsCapturing(true);
    const location = await captureLocation();
    setIsCapturing(false);
    clockOut.mutate(location ?? {}, { onSuccess: () => toast.success(t("Clocked out.")) });
  }

  const isPending = isCapturing || clockIn.isPending || clockOut.isPending;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4" /> {t("Attendance")}
        </CardTitle>
        {!isLoading && (
          <Badge variant={status?.clockedIn ? "default" : "secondary"}>
            {status?.clockedIn ? t("Working") : t("Not clocked in")}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {status?.clockedIn && status.since ? (
            <p>{t("Since {{time}}", { time: formatRelativeTime(status.since) })}</p>
          ) : status?.canManuallyClockIn ? (
            <p>{t("You clocked out earlier today.")}</p>
          ) : (
            <p>{t("Attendance starts automatically when you open the app.")}</p>
          )}
          {status && status.sessionCount > 1 && (
            <p className="text-xs">
              {t("{{count}} sessions today · {{hours}}h {{minutes}}m total", {
                count: status.sessionCount,
                hours: Math.floor(status.totalWorkingMinutes / 60),
                minutes: status.totalWorkingMinutes % 60,
              })}
            </p>
          )}
        </div>
        {status?.clockedIn ? (
          <Button size="sm" variant="outline" disabled={isPending} onClick={handleClockOut}>
            <LogOut className="mr-1 h-4 w-4" /> {t("Clock Out")}
          </Button>
        ) : status?.canManuallyClockIn ? (
          <Button size="sm" disabled={isPending} onClick={handleClockIn}>
            <LogIn className="mr-1 h-4 w-4" /> {t("Clock In")}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
