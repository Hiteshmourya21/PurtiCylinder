"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { cn } from "@/lib/utils";
import { useManagerCan } from "@/hooks/utilities/useManagerCan";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useAssignDeliveryAgentApi, useAssignmentSuggestionsApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { isPendingManagerAction } from "@/utils/format";
import type { AgentSuggestion } from "@/types";

type Priority = "none" | "normal" | "high" | "urgent";

// Delivery Pro's "assisted assignment" — a ranked suggestion panel (distance
// + current workload + attendance/stock awareness, see backend
// AgentSuggestionService) shown above the original plain agent picker, which
// stays as both the fallback (Delivery Pro not on the agency's plan — the
// suggestions query just errors and this silently degrades to the old
// picker) and the manual-override path (the admin always makes the final
// call, never auto-assigned).
//
// Doubles as the reassignment dialog when `currentAgentId` is set — the
// backend requires a reason in that case (see OrdersService.assignDeliveryAgent).
export function AssignAgentDialog({
  orderId,
  currentAgentId,
  isLoaded = false,
}: {
  orderId: string;
  currentAgentId?: string | null;
  /** The current agent has the cylinders on their truck, and keeps them. */
  isLoaded?: boolean;
}) {
  const { t } = useTranslation();
  const isReassignment = !!currentAgentId;
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [expectedDeliveryBy, setExpectedDeliveryBy] = useState("");
  const [reason, setReason] = useState("");
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });
  const { data: suggestions, isLoading: suggestionsLoading, isError: suggestionsError } = useAssignmentSuggestionsApi(
    orderId,
    open,
  );
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const can = useManagerCan();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  // The backend refuses the whole assignment if it carries a field this manager may not set.
  const canSetPriority = hasDeliveryPro && can("setPriority");
  const canSetDate = hasDeliveryPro && can("setExpectedDelivery");
  const assign = useAssignDeliveryAgentApi();

  const hasSuggestions = !suggestionsError && (suggestions?.suggestions.length ?? 0) > 0;
  const reasonMissing = isReassignment && !reason.trim();

  function handleAssign(id: string) {
    if (reasonMissing) {
      toast.error(t("A reason is required to reassign an order."));
      return;
    }
    assign.mutate(
      {
        orderId,
        deliveryAgentId: id,
        ...(canSetPriority ? { priority: priority === "none" ? null : priority } : {}),
        ...(canSetDate && expectedDeliveryBy ? { expectedDeliveryBy: new Date(expectedDeliveryBy).toISOString() } : {}),
        ...(isReassignment ? { reason: reason.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) {
            toast.info(t("Submitted for admin approval."));
          } else {
            toast.success(isReassignment ? t("Order reassigned.") : t("Agent assigned."));
          }
          setOpen(false);
          setReason("");
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {isReassignment ? t("Reassign") : t("Assign")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isReassignment ? t("Reassign delivery agent") : t("Assign a delivery agent")}</DialogTitle>
        </DialogHeader>

        {isLoaded && (
          <p className="rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn">
            {t("The cylinders stay on the first agent's truck, and that agent returns them. The new agent loads from the godown.")}
          </p>
        )}

        {suggestionsLoading && <Skeleton className="h-24 w-full" />}

        {!suggestionsLoading && hasSuggestions && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">{t("Suggested agents")}</p>
            {suggestions!.suggestions
              .filter((agent) => agent.agentId !== currentAgentId)
              .map((agent: AgentSuggestion) => (
                <div
                  key={agent.agentId}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md border p-2.5 text-sm",
                    agent.recommended && "border-primary bg-primary/5",
                  )}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-medium">
                      {agent.recommended && <Star className="h-3.5 w-3.5 shrink-0 fill-warn text-warn" />}
                      <span className="truncate">{agent.agentName}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {agent.distanceKm != null
                        ? t("{{km}} km from customer", { km: agent.distanceKm.toFixed(1) })
                        : t("Location unknown")}
                      {" · "}
                      {t("{{count}} active orders", { count: agent.activeOrderCount })}
                      {agent.cylindersAssigned > 0 &&
                        ` · ${t("{{count}} cylinders assigned", { count: agent.cylindersAssigned })}`}
                      {!agent.isAvailable && ` · ${t("On delivery")}`}
                      {agent.isWorkingToday === false && ` · ${t("Not clocked in today")}`}
                      {agent.hasRequiredStock === false && ` · ${t("Missing required stock")}`}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={assign.isPending || reasonMissing}
                    onClick={() => handleAssign(agent.agentId)}
                    className="shrink-0"
                  >
                    {isReassignment ? t("Reassign") : t("Assign")}
                  </Button>
                </div>
              ))}
          </div>
        )}

        {canSetPriority && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">{t("Priority")}</p>
            <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
              <SelectTrigger aria-label={t("Priority")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("None")}</SelectItem>
                <SelectItem value="normal">{t("Normal")}</SelectItem>
                <SelectItem value="high">{t("High")}</SelectItem>
                <SelectItem value="urgent">{t("Urgent")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {canSetDate && (
          <div className="space-y-1.5">
            <Label htmlFor="expected-delivery-by" className="text-xs font-medium text-muted-foreground">
              {t("Expected delivery date (optional)")}
            </Label>
            <Input
              id="expected-delivery-by"
              type="date"
              value={expectedDeliveryBy}
              onChange={(e) => setExpectedDeliveryBy(e.target.value)}
            />
          </div>
        )}

        {isReassignment && (
          <div className="space-y-1.5">
            <Label htmlFor="reassign-reason" className="text-xs font-medium text-muted-foreground">
              {t("Reason for reassignment")}
            </Label>
            <Textarea
              id="reassign-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("e.g. Agent unavailable, vehicle breakdown...")}
              rows={2}
            />
          </div>
        )}

        <div className="space-y-1.5">
          {hasSuggestions && <p className="text-xs text-muted-foreground">{t("Or pick manually")}</p>}
          <Select value={agentId} onValueChange={setAgentId}>
            <SelectTrigger aria-label={t("Select an agent")} className="w-full">
              <SelectValue placeholder={t("Select an agent")} />
            </SelectTrigger>
            <SelectContent>
              {agents?.data
                .filter((agent) => agent._id !== currentAgentId)
                .map((agent) => (
                  <SelectItem key={agent._id} value={agent._id}>
                    {agent.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button disabled={!agentId || assign.isPending || reasonMissing} onClick={() => handleAssign(agentId)}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
