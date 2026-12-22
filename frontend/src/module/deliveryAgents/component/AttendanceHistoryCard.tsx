"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useAttendanceListApi,
  useAssignShiftApi,
  useMarkLeaveApi,
  useShiftsListApi,
} from "@/hooks/api/attendance/useAttendanceApi";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { formatDate } from "@/utils/format";
import type { AttendanceRecordStatus } from "@/types";
import { ActivityTimeline } from "./ActivityTimeline";
import { AttendanceCalendar } from "./AttendanceCalendar";
import { AttendanceCorrectionDialog } from "./AttendanceCorrectionDialog";

const STATUS_VARIANT: Record<AttendanceRecordStatus, "default" | "secondary" | "destructive" | "outline"> = {
  present: "secondary",
  late: "outline",
  absent: "destructive",
  leave: "outline",
};

export function AttendanceHistoryCard({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const attendance = useAttendanceListApi({ userId: agentId });
  const { data: agent } = useUserDetailApi(agentId);
  const { data: shifts } = useShiftsListApi();
  const assignShift = useAssignShiftApi();
  const markLeave = useMarkLeaveApi();
  const [leaveDate, setLeaveDate] = useState("");

  const records = attendance.data?.data;
  const activeShifts = (shifts ?? []).filter((s) => s.isActive || s._id === agent?.shift);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Shift & Leave")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label>{t("Shift")}</Label>
              <Select
                value={agent?.shift ?? "none"}
                onValueChange={(v) => {
                  assignShift.mutate(
                    { userId: agentId, shiftId: v === "none" ? null : v },
                    { onSuccess: () => toast.success(t("Shift updated.")) },
                  );
                }}
              >
                <SelectTrigger aria-label={t("Shift")} className="w-48">
                  <SelectValue placeholder={t("No shift")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("No shift")}</SelectItem>
                  {activeShifts.map((shift) => (
                    <SelectItem key={shift._id} value={shift._id}>
                      {shift.name} ({shift.startTime}–{shift.endTime})
                      {!shift.isActive && ` — ${t("disabled")}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leave-date">{t("Mark Leave")}</Label>
              <Input id="leave-date" type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className="w-40" />
            </div>
            <Button
              variant="outline"
              disabled={!leaveDate || markLeave.isPending}
              onClick={() =>
                markLeave.mutate(
                  { userId: agentId, date: leaveDate },
                  { onSuccess: () => { toast.success(t("Marked as leave.")); setLeaveDate(""); } },
                )
              }
            >
              {t("Mark Leave")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <ActivityTimeline agentId={agentId} />

      <AttendanceCalendar agentId={agentId} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Attendance History")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!records ? (
            <SectionPending query={attendance} />
          ) : records.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No attendance recorded yet.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>{t("Sessions")}</TableHead>
                    <TableHead>{t("Duration")}</TableHead>
                    <TableHead>{t("Status")}</TableHead>
                    <TableHead className="text-right">{t("Actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => (
                    <TableRow key={record._id}>
                      <TableCell className="text-sm">{formatDate(record.date)}</TableCell>
                      <TableCell label={t("Sessions")} className="text-sm text-muted-foreground">{record.sessions.length}</TableCell>
                      <TableCell label={t("Duration")} className="text-sm text-muted-foreground">
                        {Math.floor(record.totalWorkingMinutes / 60)}h {record.totalWorkingMinutes % 60}m
                      </TableCell>
                      <TableCell label={t("Status")}>
                        <Badge variant={STATUS_VARIANT[record.status]}>{t(record.status)}</Badge>
                        {record.corrections?.length > 0 && (
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            ({t("corrected")})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <AttendanceCorrectionDialog record={record} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
