"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCorrectAttendanceApi } from "@/hooks/api/attendance/useAttendanceApi";
import type { AttendanceRecord, AttendanceRecordStatus } from "@/types";

// Admin correction — every change requires a reason and lands in the
// record's `corrections` audit trail (see AttendanceService.correctRecord).
// Never a silent overwrite. See §13 of the attendance-redesign brief.
function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AttendanceCorrectionDialog({ record }: { record: AttendanceRecord }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState(() =>
    record.sessions.map((s) => ({
      clockInAt: toLocalInputValue(s.clockInAt),
      clockOutAt: s.clockOutAt ? toLocalInputValue(s.clockOutAt) : "",
    })),
  );
  const [status, setStatus] = useState<AttendanceRecordStatus>(record.status);
  const [reason, setReason] = useState("");
  const correct = useCorrectAttendanceApi();

  function updateSession(i: number, field: "clockInAt" | "clockOutAt", value: string) {
    setSessions((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)));
  }

  function handleSave() {
    if (!reason.trim()) {
      toast.error(t("A reason is required."));
      return;
    }
    correct.mutate(
      {
        id: record._id,
        sessions: sessions.map((s) => ({
          clockInAt: new Date(s.clockInAt).toISOString(),
          clockOutAt: s.clockOutAt ? new Date(s.clockOutAt).toISOString() : undefined,
        })),
        status,
        reason: reason.trim(),
      },
      { onSuccess: () => { toast.success(t("Attendance record updated.")); setOpen(false); } },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t("Correct")}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Correct Attendance")}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Status")}</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as AttendanceRecordStatus)}>
              <SelectTrigger aria-label={t("Status")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="present">{t("present")}</SelectItem>
                <SelectItem value="late">{t("late")}</SelectItem>
                <SelectItem value="absent">{t("absent")}</SelectItem>
                <SelectItem value="leave">{t("leave")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {sessions.map((session, i) => (
            <div key={i} className="grid gap-3 rounded-md sm:grid-cols-2 border p-3">
              <div className="space-y-1.5">
                <Label>{t("Clock In")}</Label>
                <Input
                  type="datetime-local"
                  value={session.clockInAt}
                  onChange={(e) => updateSession(i, "clockInAt", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Clock Out")}</Label>
                <Input
                  type="datetime-local"
                  value={session.clockOutAt}
                  onChange={(e) => updateSession(i, "clockOutAt", e.target.value)}
                />
              </div>
            </div>
          ))}

          <div className="space-y-1.5">
            <Label htmlFor="correction-reason">{t("Reason")} *</Label>
            <Textarea
              id="correction-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("e.g. Agent forgot to clock out")}
            />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSave} disabled={correct.isPending}>
            {t("Save Correction")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
