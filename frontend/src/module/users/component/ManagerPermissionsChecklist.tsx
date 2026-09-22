"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { MANAGER_PERMISSION_KEYS, MANAGER_PERMISSION_LABELS } from "../constant/managerPermissions";
import type { ManagerPermissions } from "@/types";

// One row per ManagerPermissionKey: an "enabled" checkbox, and — only once
// enabled — a "2-step verification" sub-checkbox. The approval workflow
// itself isn't built yet (Increment 2); this only stores the flag so admin
// can start configuring it now without re-touching every manager later.
export function ManagerPermissionsChecklist({
  value,
  onChange,
}: {
  value: ManagerPermissions;
  onChange: (next: ManagerPermissions) => void;
}) {
  const { t } = useTranslation();

  function setPermission(key: (typeof MANAGER_PERMISSION_KEYS)[number], patch: { enabled?: boolean; requiresApproval?: boolean }) {
    const current = value[key] ?? { enabled: false, requiresApproval: false };
    const next = { ...current, ...patch };
    if (!next.enabled) next.requiresApproval = false;
    onChange({ ...value, [key]: next });
  }

  return (
    <div className="space-y-1 rounded-md border p-3">
      {MANAGER_PERMISSION_KEYS.map((key) => {
        const setting = value[key] ?? { enabled: false, requiresApproval: false };
        const { label, description } = MANAGER_PERMISSION_LABELS[key];
        return (
          <div
            key={key}
            className={cn(
              "flex flex-wrap items-start justify-between gap-2 rounded-md px-2 py-2 text-sm",
              setting.enabled && "bg-accent/50",
            )}
          >
            <label className="flex min-w-0 flex-1 items-start gap-2">
              <Checkbox
                className="mt-0.5"
                checked={setting.enabled}
                onCheckedChange={(next) => setPermission(key, { enabled: next === true })}
              />
              <span className="min-w-0">
                <span className="block font-medium">{t(label)}</span>
                <span className="block text-xs text-muted-foreground">{t(description)}</span>
              </span>
            </label>
            {setting.enabled && (
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                <Checkbox
                  checked={setting.requiresApproval}
                  onCheckedChange={(next) => setPermission(key, { requiresApproval: next === true })}
                />
                {t("2-step verification")}
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}
