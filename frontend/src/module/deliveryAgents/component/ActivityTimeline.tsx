"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgentActivityTimelineApi } from "@/hooks/api/attendance/useAttendanceApi";
import { formatDateTime } from "@/utils/format";

interface TimelineRow {
  at: string;
  label: string;
  detail?: string;
}

// Merges sessions + activity events + inactivity gaps into one chronological,
// human-readable list — the backend deliberately returns these as separate
// arrays (each has its own shape/purpose); this is purely a presentation
// concern. See the 2026-09-18 attendance-redesign brief §11.
function buildRows(
  t: (source: string, params?: Record<string, string | number>) => string,
  timeline: ReturnType<typeof useAgentActivityTimelineApi>["data"],
): TimelineRow[] {
  if (!timeline) return [];
  const rows: TimelineRow[] = [];

  timeline.sessions.forEach((session, i) => {
    rows.push({
      at: session.clockInAt,
      label: session.source === "auto_first_open" ? t("Auto clock-in") : t("Manual clock-in"),
      detail: t("Session {{n}}", { n: i + 1 }),
    });
    if (session.clockOutAt) {
      rows.push({ at: session.clockOutAt, label: t("Clocked out"), detail: t("Manual") });
    }
  });

  for (const event of timeline.events) {
    if (event.type === "navigation_started") rows.push({ at: event.at, label: t("Opened navigation for an order") });
    if (event.type === "navigation_returned") rows.push({ at: event.at, label: t("Returned to the app") });
  }

  for (const gap of timeline.inactivityGaps) {
    rows.push({
      at: gap.from,
      label: t("App inactive"),
      detail: gap.reason === "navigation" ? t("Possible reason: Google Maps navigation opened") : t("No reason available"),
    });
  }

  return rows.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

export function ActivityTimeline({ agentId, date }: { agentId: string; date?: string }) {
  const { t } = useTranslation();
  const { data: timeline, isLoading } = useAgentActivityTimelineApi(agentId, date);

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (!timeline) return null;

  const rows = buildRows(t, timeline);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t("Today's Activity")}</CardTitle>
        {timeline.status && <Badge variant={timeline.status === "absent" ? "destructive" : "secondary"}>{t(timeline.status)}</Badge>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">{t("Attendance duration")}</p>
            <p className="font-medium">
              {Math.floor(timeline.totalWorkingMinutes / 60)}h {timeline.totalWorkingMinutes % 60}m
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("App active")}</p>
            <p className="font-medium">
              {Math.floor(timeline.appActiveMinutes / 60)}h {timeline.appActiveMinutes % 60}m
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("Sessions")}</p>
            <p className="font-medium">{timeline.sessions.length}</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("\"App active\" is the time CylinderKhata was actively open — not proof of work performed.")}
        </p>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No activity recorded for this day.")}</p>
        ) : (
          <ol className="space-y-3 border-l pl-4">
            {rows.map((row, i) => (
              <li key={i} className="relative">
                <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-primary" />
                <p className="text-sm font-medium">{row.label}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(row.at)}
                  {row.detail && ` · ${row.detail}`}
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
