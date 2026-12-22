"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { CreateTenantUserDialog } from "@/module/users/component/CreateTenantUserDialog";
import type { User } from "@/types";
import { StepFrame } from "./StepFrame";

export function AgentStep({ agents, onNext }: { agents: User[]; onNext: () => void }) {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const hasAgent = agents.length > 0;

  return (
    <>
      <StepFrame
        title={t("Who delivers for you?")}
        description={t("Each agent signs in with their own email and password, and sees only their own deliveries.")}
        onNext={hasAgent ? onNext : () => setIsAdding(true)}
        nextLabel={hasAgent ? t("Next") : t("Add Delivery Agent")}
      >
        {hasAgent && (
          <ul className="space-y-2">
            {agents.map((agent) => (
              <li key={agent._id} className="flex items-center gap-2">
                <CircleCheck aria-hidden className="h-5 w-5 text-good" /> {agent.name}
              </li>
            ))}
          </ul>
        )}
      </StepFrame>
      <button
        type="button"
        className="min-h-11 text-link hover:underline"
        onClick={hasAgent ? () => setIsAdding(true) : onNext}
      >
        {hasAgent ? t("Add another agent") : t("Skip for now")}
      </button>
      {/* Beside the form above, never in it: a form can't hold another one. */}
      <CreateTenantUserDialog
        role="delivery_agent"
        triggerLabel="Add Delivery Agent"
        dialogTitle="Add a new delivery agent"
        open={isAdding}
        onOpenChange={setIsAdding}
      />
    </>
  );
}
