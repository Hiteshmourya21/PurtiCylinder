"use client";

import { toast } from "sonner";
import { Ban, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import type { User } from "@/types";

// Blocks/restores login only — an already-issued access token stays valid
// until it expires naturally (see AuthService.login/refresh, which is where
// isActive is actually enforced). Shared between the customer and delivery
// agent detail pages since the action is identical either way.
export function DisableLoginToggle({ user, role }: { user: User; role: "consumer" | "delivery_agent" }) {
  const { t } = useTranslation();
  const updateUser = useUpdateUserApi(role);

  if (user.isActive === false) {
    return (
      <Button
        size="sm"
        disabled={updateUser.isPending}
        onClick={() =>
          updateUser.mutate({ id: user._id, isActive: true }, { onSuccess: () => toast.success(t("Login enabled.")) })
        }
      >
        <CheckCircle2 className="mr-1 h-4 w-4" /> {t("Enable Login")}
      </Button>
    );
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
          <Ban className="mr-1 h-4 w-4" /> {t("Disable Login")}
        </Button>
      }
      title={t("Disable login for {{name}}?", { name: user.name })}
      description={t("They can't sign in until you enable it again. Their orders and records are kept.")}
      confirmLabel={t("Disable Login")}
      isPending={updateUser.isPending}
      onConfirm={(close) =>
        updateUser.mutate(
          { id: user._id, isActive: false },
          {
            onSuccess: () => {
              toast.success(t("Login disabled."));
              close();
            },
          },
        )
      }
    />
  );
}
