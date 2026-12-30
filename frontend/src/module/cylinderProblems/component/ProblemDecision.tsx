"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useAssignCylinderProblemApi,
  useRejectCylinderProblemApi,
} from "@/hooks/api/cylinderProblems/useCylinderProblemsApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector } from "@/redux/hooks";
import type { CylinderProblem } from "@/types";
import { refId } from "@/utils/format";

/** Choose who visits, or close the report with a reason. */
export function ProblemDecision({ problem }: { problem: CylinderProblem }) {
  const { t } = useTranslation();
  const isOwner = useAppSelector((state) => state.adminUser.user?.role === "admin");
  if (problem.status !== "reported" && problem.status !== "assigned") return null;
  if (problem.wish === "money" && !isOwner) {
    return <p className="text-sm text-muted-foreground">{t("Only the owner can give money back.")}</p>;
  }
  return (
    <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
      <ChooseAgent problem={problem} />
      <RejectProblem problem={problem} />
    </div>
  );
}

function ChooseAgent({ problem }: { problem: CylinderProblem }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState("");
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });
  const assign = useAssignCylinderProblemApi();
  const current = problem.agent && refId(problem.agent);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={current ? "outline" : "default"}>
          {current ? t("Change agent") : t("Choose agent")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Who will visit the customer?")}</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground">
          {problem.wish === "money"
            ? t("The agent takes the faulty cylinder back. Its price goes to the customer's khata.")
            : t("The agent takes the faulty cylinder back and gives a filled one. The customer pays nothing.")}
        </p>
        <Select value={agentId} onValueChange={setAgentId}>
          <SelectTrigger aria-label={t("Select an agent")} className="w-full">
            <SelectValue placeholder={t("Select an agent")} />
          </SelectTrigger>
          <SelectContent>
            {agents?.data
              .filter((agent) => agent._id !== current)
              .map((agent) => (
                <SelectItem key={agent._id} value={agent._id}>
                  {agent.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button
            disabled={!agentId || assign.isPending}
            onClick={() =>
              assign.mutate(
                { id: problem._id, agentId },
                {
                  onSuccess: () => {
                    toast.success(t("The agent and the customer were told."));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectProblem({ problem }: { problem: CylinderProblem }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const reject = useRejectCylinderProblemApi();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {t("Close report")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Close without a visit?")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="reject-problem">{t("Reason. The customer sees it.")}</Label>
          <Textarea id="reject-problem" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button
            variant="destructive"
            disabled={!note.trim() || reject.isPending}
            onClick={() =>
              reject.mutate(
                { id: problem._id, note: note.trim() },
                {
                  onSuccess: () => {
                    toast.success(t("Report closed."));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Close report")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
