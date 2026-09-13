"use client";

import { toast } from "sonner";
import { Ban, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  const isActive = user.isActive !== false;

  return (
    <Button
      variant={isActive ? "outline" : "default"}
      size="sm"
      className={isActive ? "text-destructive hover:text-destructive" : ""}
      disabled={updateUser.isPending}
      onClick={() =>
        updateUser.mutate(
          { id: user._id, isActive: !isActive },
          {
            onSuccess: () =>
              toast.success(isActive ? t("Login disabled.") : t("Login enabled.")),
          },
        )
      }
    >
      {isActive ? (
        <>
          <Ban className="mr-1 h-4 w-4" /> {t("Disable Login")}
        </>
      ) : (
        <>
          <CheckCircle2 className="mr-1 h-4 w-4" /> {t("Enable Login")}
        </>
      )}
    </Button>
  );
}
