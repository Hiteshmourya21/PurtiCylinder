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
import { formatRelativeTime } from "@/utils/format";

// Managing Pro — attendance. Location is best-effort (same one-shot
// getCurrentPosition pattern as DeliveryLocationNotice) and never blocks the
// punch if unavailable/denied; this isn't the continuous live-tracking
// watch, just a single point captured at the moment of the punch.
function captureLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => resolve(null),
      { maximumAge: 30_000, timeout: 5_000 },
    );
  });
}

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
            {status?.clockedIn ? t("Clocked in") : t("Clocked out")}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {status?.clockedIn && status.since
            ? t("Since {{time}}", { time: formatRelativeTime(status.since) })
            : t("You're not clocked in yet today.")}
        </p>
        {status?.clockedIn ? (
          <Button size="sm" variant="outline" disabled={isPending} onClick={handleClockOut}>
            <LogOut className="mr-1 h-4 w-4" /> {t("Clock Out")}
          </Button>
        ) : (
          <Button size="sm" disabled={isPending} onClick={handleClockIn}>
            <LogIn className="mr-1 h-4 w-4" /> {t("Clock In")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
