"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { formatDateTime } from "@/utils/format";
import type { AttendanceRecordStatus } from "@/types";

const STATUS_VARIANT: Record<AttendanceRecordStatus, "default" | "secondary" | "destructive" | "outline"> = {
  present: "secondary",
  late: "outline",
  absent: "destructive",
  leave: "outline",
};

export function AttendanceHistoryCard({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const { data } = useAttendanceListApi({ userId: agentId });
  const { data: agent } = useUserDetailApi(agentId);
  const { data: shifts } = useShiftsListApi();
  const assignShift = useAssignShiftApi();
  const markLeave = useMarkLeaveApi();
  const [leaveDate, setLeaveDate] = useState("");

  const records = data?.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Attendance")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 border-b pb-4">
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
              <SelectTrigger className="w-48">
                <SelectValue placeholder={t("No shift")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("No shift")}</SelectItem>
                {(shifts ?? []).map((shift) => (
                  <SelectItem key={shift._id} value={shift._id}>
                    {shift.name} ({shift.startTime}–{shift.endTime})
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

        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No attendance recorded yet.")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Clocked In")}</TableHead>
                <TableHead>{t("Clocked Out")}</TableHead>
                <TableHead>{t("Duration")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow key={record._id}>
                  <TableCell className="text-sm">{formatDateTime(record.clockInAt)}</TableCell>
                  <TableCell className="text-sm">
                    {record.clockOutAt ? formatDateTime(record.clockOutAt) : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {record.workingMinutes != null
                      ? `${Math.floor(record.workingMinutes / 60)}h ${record.workingMinutes % 60}m`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[record.status]}>{t(record.status)}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
