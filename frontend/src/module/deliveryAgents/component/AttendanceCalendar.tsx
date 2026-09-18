"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgentAttendanceCalendarApi } from "@/hooks/api/attendance/useAttendanceApi";
import type { AttendanceCalendarDay, AttendanceRecordStatus } from "@/types";

const STATUS_COLOR: Record<AttendanceRecordStatus, string> = {
  present: "bg-green-500",
  late: "bg-amber-400",
  absent: "bg-destructive",
  leave: "bg-sky-400",
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthRange(year: number, month: number) {
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 0);
  return { from, to };
}

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

// A GitHub/LeetCode-style activity calendar — one cell per calendar day,
// colored by status (never by duration alone, so a short present day and a
// long one both read as clearly "present"; hover shows the actual hours).
// See the 2026-09-18 attendance-redesign brief §12.
export function AttendanceCalendar({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<AttendanceCalendarDay | null>(null);

  const { from, to } = monthRange(cursor.getFullYear(), cursor.getMonth());
  const { data: days, isLoading } = useAgentAttendanceCalendarApi(agentId, toIsoDate(from), toIsoDate(to));

  const byDate = useMemo(() => {
    const map = new Map<string, AttendanceCalendarDay>();
    (days ?? []).forEach((d) => map.set(d.date.slice(0, 10), d));
    return map;
  }, [days]);

  const cells = useMemo(() => {
    const firstWeekday = (from.getDay() + 6) % 7; // Monday = 0
    const totalDays = to.getDate();
    const out: (AttendanceCalendarDay | null)[] = Array.from({ length: firstWeekday }, () => null);
    for (let day = 1; day <= totalDays; day++) {
      const date = new Date(cursor.getFullYear(), cursor.getMonth(), day);
      out.push(byDate.get(toIsoDate(date)) ?? { date: toIsoDate(date), status: "absent", totalWorkingMinutes: 0, sessionCount: -1 });
    }
    return out;
  }, [from, to, cursor, byDate]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t("Attendance Calendar")}</CardTitle>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-32 text-center text-sm font-medium">
            {cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </span>
          <Button variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <>
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground">
              {WEEKDAY_LABELS.map((w) => (
                <div key={w}>{t(w)}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((cell, i) =>
                cell === null ? (
                  <div key={i} />
                ) : cell.sessionCount === -1 ? (
                  // No record at all for this day (future date, or before Managing Pro existed).
                  <div key={i} className="aspect-square rounded-sm border border-dashed" />
                ) : (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedDay(cell)}
                    className={cn(
                      "aspect-square rounded-sm opacity-80 transition-opacity hover:opacity-100",
                      STATUS_COLOR[cell.status],
                    )}
                    title={`${cell.date.slice(0, 10)} — ${t(cell.status)}`}
                  />
                ),
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {(Object.keys(STATUS_COLOR) as AttendanceRecordStatus[]).map((status) => (
                <span key={status} className="flex items-center gap-1.5">
                  <span className={cn("h-2.5 w-2.5 rounded-sm", STATUS_COLOR[status])} />
                  {t(status)}
                </span>
              ))}
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-dashed" />
                {t("No record")}
              </span>
            </div>

            {selectedDay && (
              <div className="rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {new Date(selectedDay.date).toLocaleDateString(undefined, { day: "numeric", month: "long" })}
                </p>
                <p className="text-muted-foreground">
                  {t(selectedDay.status)}
                  {selectedDay.sessionCount > 0 &&
                    ` · ${Math.floor(selectedDay.totalWorkingMinutes / 60)}h ${selectedDay.totalWorkingMinutes % 60}m · ${t("{{count}} sessions", { count: selectedDay.sessionCount })}`}
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
