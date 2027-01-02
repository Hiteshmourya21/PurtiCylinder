"use client";

import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useSetPermissionsApi } from "@/hooks/api/users/useUsersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { AGENT_COMPLETE_OPTIONS, EXTRA_LOAD_OPTIONS, PICKUP_WITHOUT_PHONE_OPTIONS } from "@/module/settings/component/OrderSettings";
import { PickRow, SettingsGroup } from "@/module/settings/component/SettingsRows";
import { useAppSelector } from "@/redux/hooks";
import type { Permissions, User } from "@/types";

interface Option {
  value: string;
  label: string;
  description?: string;
}
interface PermissionRow {
  key: keyof Permissions;
  title: string;
  options: Option[];
  /** What applies when Settings says nothing. */
  fallback: string;
}

const YES_NO: Option[] = [
  { value: "true", label: "Allowed" },
  { value: "false", label: "Not allowed" },
];

const ROWS: Record<"delivery_agent" | "consumer", PermissionRow[]> = {
  delivery_agent: [
    { key: "agentsCanTakeOrders", title: "Take orders themselves", options: YES_NO, fallback: "false" },
    { key: "agentCompleteMode", title: "Complete orders", options: AGENT_COMPLETE_OPTIONS, fallback: "off" },
    {
      key: "pickupWithoutPhoneMode",
      title: "Collect empties if the customer has no phone",
      options: PICKUP_WITHOUT_PHONE_OPTIONS,
      fallback: "approval",
    },
    { key: "extraLoadMode", title: "Load more than the orders need", options: EXTRA_LOAD_OPTIONS, fallback: "off" },
    { key: "agentsCanSellExtra", title: "Give more than ordered", options: YES_NO, fallback: "false" },
    { key: "agentsCanLoadSpare", title: "Load spare without an order", options: YES_NO, fallback: "false" },
    { key: "agentsCanCollectUdhar", title: "Collect udhar", options: YES_NO, fallback: "true" },
  ],
  consumer: [{ key: "customersCanCancel", title: "Cancel an order", options: YES_NO, fallback: "true" }],
};

const SAME = "same";
const toValue = (text: string) => (text === SAME ? null : text === "true" ? true : text === "false" ? false : text);

/** Rules for this one person. Each follows Settings until the owner chooses something else here. */
export function PersonPermissions({ user }: { user: User }) {
  const { t } = useTranslation();
  const isOwner = useAppSelector((state) => state.adminUser.user?.role === "admin");
  const { data: config } = useAgencyConfigurationApi();
  const setPermissions = useSetPermissionsApi();
  if (!isOwner || !config || (user.role !== "delivery_agent" && user.role !== "consumer")) return null;

  return (
    <SettingsGroup title={t("What {{name}} can do", { name: user.name })}>
      {ROWS[user.role].map(({ key, title, options, fallback }) => {
        const labelOf = (value: string) => t(options.find((option) => option.value === value)?.label ?? value);
        const own = user.permissionOverrides?.[key] ?? null;
        const same = t("Same as Settings ({{value}})", { value: labelOf(String(config.businessConfig[key] ?? fallback)) });
        return (
          <PickRow
            key={key}
            title={t(title)}
            detail={own === null ? same : labelOf(String(own))}
            badge={own !== null && <Badge variant="outline">{t("Own rule")}</Badge>}
            value={own === null ? SAME : String(own)}
            options={[
              { value: SAME, label: same, description: t("Changes when you change Settings.") },
              ...options.map(({ value, label, description }) => ({
                value,
                label: t(label),
                description: description && t(description),
              })),
            ]}
            isSaving={setPermissions.isPending}
            onPick={(value, close) =>
              setPermissions.mutate(
                { id: user._id, changes: { [key]: toValue(value) } },
                {
                  onSuccess: () => {
                    toast.success(t("Saved."));
                    close();
                  },
                },
              )
            }
          />
        );
      })}
    </SettingsGroup>
  );
}
