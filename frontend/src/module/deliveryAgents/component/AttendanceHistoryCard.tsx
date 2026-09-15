"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAttendanceListApi } from "@/hooks/api/attendance/useAttendanceApi";
import { formatDateTime } from "@/utils/format";

export function AttendanceHistoryCard({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const { data } = useAttendanceListApi({ userId: agentId });
  const records = data?.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Attendance History")}</CardTitle>
      </CardHeader>
      <CardContent>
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
                    {record.clockOutAt ? (
                      <Badge variant="secondary">{t("Completed")}</Badge>
                    ) : (
                      <Badge>{t("In progress")}</Badge>
                    )}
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
