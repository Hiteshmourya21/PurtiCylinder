"use client";

import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration, ExtraLoadMode } from "@/types";
import { ChoiceRow, InputRow, SettingsGroup, SwitchRow } from "./SettingsRows";

type ModeOptions = { value: ExtraLoadMode; label: string; description: string }[];

export const EXTRA_LOAD_OPTIONS: ModeOptions = [
  { value: "off", label: "Not allowed", description: "Only what the orders need." },
  { value: "approval", label: "With your approval", description: "The agent asks, you approve the number." },
  { value: "allowed", label: "Allowed", description: "The agent decides alone." },
];

export const AGENT_COMPLETE_OPTIONS: ModeOptions = [
  { value: "off", label: "Not allowed", description: "Only you, or a manager with permission." },
  { value: "approval", label: "With your approval", description: "The agent asks. You see it on Today." },
  { value: "allowed", label: "Allowed", description: "Money not paid goes to the customer's udhar." },
];

export const PICKUP_WITHOUT_PHONE_OPTIONS: ModeOptions = [
  { value: "off", label: "Not allowed", description: "The customer must approve it in the app." },
  { value: "approval", label: "With your approval", description: "The agent asks. You see it on Today." },
  { value: "allowed", label: "Allowed", description: "The agent decides alone. Stock history shows it." },
];

export const DEFAULT_SLA = { enabled: true, normal: 240, high: 120, urgent: 60 };

export function AgentSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const saved = config.businessConfig;
  const extraLoadMode = saved.extraLoadMode ?? "off";
  const agentsCanSellExtra = saved.agentsCanSellExtra ?? false;
  const hasNothingToSell = agentsCanSellExtra && extraLoadMode === "off" && !saved.agentsCanLoadSpare;

  return (
    <>
      <SettingsGroup title={t("Orders")}>
        <SwitchRow
          field="agentsCanTakeOrders"
          title={t("Take orders themselves")}
          detail={t("From Nearby Orders, if no agent has it")}
          checked={saved.agentsCanTakeOrders ?? false}
        />
        <ChoiceRow
          title={t("Complete orders")}
          value={saved.agentCompleteMode ?? "off"}
          options={AGENT_COMPLETE_OPTIONS}
          toPatch={(agentCompleteMode) => ({ agentCompleteMode })}
        />
      </SettingsGroup>
      <SettingsGroup title={t("Empty cylinders")}>
        <ChoiceRow
          title={t("Collect empties if the customer has no phone")}
          value={saved.pickupWithoutPhoneMode ?? "approval"}
          options={PICKUP_WITHOUT_PHONE_OPTIONS}
          toPatch={(pickupWithoutPhoneMode) => ({ pickupWithoutPhoneMode })}
        />
      </SettingsGroup>
      <SettingsGroup title={t("Money")}>
        <SwitchRow
          field="agentsCanCollectUdhar"
          title={t("Collect udhar")}
          detail={t("Day close shows you each customer and amount")}
          checked={saved.agentsCanCollectUdhar ?? true}
        />
      </SettingsGroup>
      <SettingsGroup title={t("Extra cylinders")}>
        <ChoiceRow
          title={t("Load more than the orders need")}
          value={extraLoadMode}
          options={EXTRA_LOAD_OPTIONS}
          toPatch={(mode) => ({ extraLoadMode: mode })}
        />
        <SwitchRow
          field="agentsCanLoadSpare"
          title={t("Load spare without an order")}
          detail={t("From any warehouse, on My Truck")}
          checked={saved.agentsCanLoadSpare ?? false}
        />
        <SwitchRow
          field="agentsCanSellExtra"
          title={t("Give more than ordered")}
          detail={
            hasNothingToSell
              ? t("Allow loading more too, or they have nothing extra to give")
              : t("At the door, added to the bill")
          }
          warn={hasNothingToSell}
          checked={agentsCanSellExtra}
        />
      </SettingsGroup>
    </>
  );
}

export function CustomerSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const saved = config.businessConfig;
  const reportDays = saved.problemReportDays ?? 7;

  return (
    <SettingsGroup>
      <SwitchRow
        field="customersCanCancel"
        title={t("Cancel an order")}
        detail={t("Until the agent loads it")}
        checked={saved.customersCanCancel ?? true}
      />
      <InputRow
        title={t("Report a faulty cylinder")}
        detail={t("Within {{count}} days of delivery", { count: reportDays })}
        value={String(reportDays)}
        hint={t("Days after the delivery, from 1 to 60. You can always enter one yourself.")}
        inputProps={{ type: "number", inputMode: "numeric", min: 1, max: 60 }}
        toPatch={(text) => {
          const days = Number(text);
          if (!Number.isInteger(days) || days < 1 || days > 60) return t("Enter a number from 1 to 60.");
          return { problemReportDays: days };
        }}
      />
      <InputRow
        title={t("Phone number to call you")}
        detail={saved.customerPhone || t("Not set")}
        value={saved.customerPhone ?? ""}
        hint={t("Customers see it on their orders. Leave it empty to hide it.")}
        inputProps={{ type: "tel", maxLength: 16 }}
        toPatch={(text) => {
          if (text && !/^\+?[0-9 ]{10,16}$/.test(text)) return t("Check the phone number.");
          return { customerPhone: text || null };
        }}
      />
    </SettingsGroup>
  );
}

const PRIORITIES = [
  { key: "normal", label: "Normal orders" },
  { key: "high", label: "High priority" },
  { key: "urgent", label: "Urgent orders" },
] as const;

export function DeliveryTimeSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const limits = config.businessConfig.defaultSlaMinutes ?? DEFAULT_SLA;

  return (
    <>
      <SettingsGroup>
        <ChoiceRow
          title={t("Promise a delivery time")}
          value={limits.enabled ? "on" : "off"}
          options={[
            { value: "on", label: "On", description: "Late orders are marked as delayed." },
            { value: "off", label: "Off" },
          ]}
          toPatch={(value) => ({ defaultSlaMinutes: { ...limits, enabled: value === "on" } })}
        />
      </SettingsGroup>
      {limits.enabled && (
        <SettingsGroup title={t("Time from giving the order to an agent")}>
          {PRIORITIES.map(({ key, label }) => (
            <InputRow
              key={key}
              title={t(label)}
              detail={t("{{count}} minutes", { count: limits[key] })}
              value={String(limits[key])}
              hint={t("In minutes")}
              inputProps={{ type: "number", inputMode: "numeric", min: 1 }}
              toPatch={(text) => {
                const minutes = Number(text);
                if (!Number.isInteger(minutes) || minutes < 1) return t("Enter a whole number above 0.");
                return { defaultSlaMinutes: { ...limits, [key]: minutes } };
              }}
            />
          ))}
        </SettingsGroup>
      )}
    </>
  );
}
