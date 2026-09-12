"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useAssignDeliveryAgentApi } from "@/hooks/api/orders/useOrdersApi";

export function AssignAgentDialog({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState("");
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });
  const assign = useAssignDeliveryAgentApi();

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
        <DialogFooter>
          <Button
            disabled={!agentId || assign.isPending}
            onClick={() =>
              assign.mutate(
                { orderId, deliveryAgentId: agentId },
                { onSuccess: () => { toast.success(t("Agent assigned.")); setOpen(false); } },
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
