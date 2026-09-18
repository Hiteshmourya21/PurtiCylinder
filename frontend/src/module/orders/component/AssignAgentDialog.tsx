"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useAssignDeliveryAgentApi, useAssignmentSuggestionsApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import type { AgentSuggestion } from "@/types";

type Priority = "normal" | "high" | "urgent";

// Delivery Pro's "assisted assignment" — a ranked suggestion panel (distance
// + current workload, see backend AgentSuggestionService) shown above the
// original plain agent picker, which stays as both the fallback (Delivery
// Pro not on the agency's plan — the suggestions query just errors and this
// silently degrades to the old picker) and the manual-override path (the
// admin always makes the final call, never auto-assigned).
export function AssignAgentDialog({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });
  const { data: suggestions, isLoading: suggestionsLoading, isError: suggestionsError } = useAssignmentSuggestionsApi(
    orderId,
    open,
  );
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const assign = useAssignDeliveryAgentApi();

  const hasSuggestions = !suggestionsError && (suggestions?.suggestions.length ?? 0) > 0;

  function handleAssign(id: string) {
    assign.mutate(
      { orderId, deliveryAgentId: id, ...(hasDeliveryPro ? { priority } : {}) },
      { onSuccess: () => { toast.success(t("Agent assigned.")); setOpen(false); } },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t("Assign")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Assign a delivery agent")}</DialogTitle>
        </DialogHeader>

        {suggestionsLoading && <Skeleton className="h-24 w-full" />}

        {!suggestionsLoading && hasSuggestions && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">{t("Suggested agents")}</p>
            {suggestions!.suggestions.map((agent: AgentSuggestion) => (
              <div
                key={agent.agentId}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border p-2.5 text-sm",
                  agent.recommended && "border-primary bg-primary/5",
                )}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1 font-medium">
                    {agent.recommended && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />}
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
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={assign.isPending}
                  onClick={() => handleAssign(agent.agentId)}
                  className="shrink-0"
                >
                  {t("Assign")}
                </Button>
              </div>
            ))}
          </div>
        )}

        {hasDeliveryPro && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">{t("Priority")}</p>
            <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">{t("Normal")}</SelectItem>
                <SelectItem value="high">{t("High")}</SelectItem>
                <SelectItem value="urgent">{t("Urgent")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          {hasSuggestions && <p className="text-xs text-muted-foreground">{t("Or pick manually")}</p>}
          <Select value={agentId} onValueChange={setAgentId}>
            <SelectTrigger>
              <SelectValue placeholder={t("Select an agent")} />
            </SelectTrigger>
            <SelectContent>
              {agents?.data.map((agent) => (
                <SelectItem key={agent._id} value={agent._id}>
                  {agent.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button disabled={!agentId || assign.isPending} onClick={() => handleAssign(agentId)}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
