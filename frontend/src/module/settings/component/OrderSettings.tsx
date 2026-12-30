"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration, ExtraLoadMode } from "@/types";

const EXTRA_LOAD_OPTIONS: { value: ExtraLoadMode; label: string; description: string }[] = [
  { value: "off", label: "Exact order only", description: "The agent can load only what the order says." },
  {
    value: "approval",
    label: "Agent asks, you approve",
    description: "You, or a manager with permission, approve the extra number first.",
  },
  { value: "allowed", label: "Agent decides", description: "The agent can load extra without asking." },
];

const AGENT_COMPLETE_OPTIONS: typeof EXTRA_LOAD_OPTIONS = [
  { value: "off", label: "Only you complete orders", description: "You, or a manager with permission, complete each order after the delivery." },
  {
    value: "approval",
    label: "Agent asks, you approve",
    description: "The agent asks after the delivery. You see it on Today and complete the order, or say no.",
  },
  {
    value: "allowed",
    label: "Agent completes",
    description: "The agent completes the order at once, and money not paid goes to the customer's udhar. You get a notification.",
  },
];

export function OrderSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const saved = config.businessConfig;
  const [agentsCanTakeOrders, setAgentsCanTakeOrders] = useState(saved.agentsCanTakeOrders ?? false);
  const [agentsCanSellExtra, setAgentsCanSellExtra] = useState(saved.agentsCanSellExtra ?? false);
  const [customersCanCancel, setCustomersCanCancel] = useState(saved.customersCanCancel ?? true);
  const [reportDays, setReportDays] = useState(saved.problemReportDays ?? 7);
  const [customerPhone, setCustomerPhone] = useState(saved.customerPhone ?? "");
  const [extraLoadMode, setExtraLoadMode] = useState<ExtraLoadMode>(saved.extraLoadMode ?? "off");
  const [agentCompleteMode, setAgentCompleteMode] = useState<ExtraLoadMode>(saved.agentCompleteMode ?? "off");
  const [slaMinutes, setSlaMinutes] = useState(
    saved.defaultSlaMinutes ?? { enabled: true, normal: 240, high: 120, urgent: 60 },
  );
  const hasDeliveryPro = config.features.deliveryPro ?? false;

  function save() {
    const phone = customerPhone.trim();
    if (phone && !/^\+?[0-9 ]{10,16}$/.test(phone)) {
      toast.error(t("Check the phone number."));
      return;
    }
    update.mutate(
      {
        agentsCanTakeOrders,
        agentsCanSellExtra,
        customersCanCancel,
        customerPhone: phone || null,
        problemReportDays: Math.min(60, Math.max(1, Math.round(reportDays) || 7)),
        extraLoadMode,
        agentCompleteMode,
        ...(hasDeliveryPro ? { defaultSlaMinutes: slaMinutes } : {}) },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Orders")}</CardTitle>
        <CardDescription>{t("What your delivery agents and customers may do on their own.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex max-w-md items-center justify-between gap-3">
          <div>
            <Label htmlFor="agents-take-orders">{t("Agents can take orders themselves")}</Label>
            <p id="agents-take-orders-hint" className="text-xs text-muted-foreground">
              {t("An agent can take an order that no agent has yet, from Nearby Orders. You get a notification, and can give the order to someone else.")}
            </p>
          </div>
          <Switch
            id="agents-take-orders"
            aria-describedby="agents-take-orders-hint"
            checked={agentsCanTakeOrders}
            onCheckedChange={setAgentsCanTakeOrders}
          />
        </div>

        <div className="flex max-w-md items-center justify-between gap-3">
          <div>
            <Label htmlFor="agents-sell-extra">{t("Agents can give more than ordered")}</Label>
            <p id="agents-sell-extra-hint" className="text-xs text-muted-foreground">
              {t("When a customer asks for more at the door, the agent gives spare cylinders from the truck. They are added to the order's bill at the same price, and you get a notification.")}
              {agentsCanSellExtra && extraLoadMode === "off" && (
                <span className="mt-1 block text-warn">
                  {t("Agents can't load spare cylinders now. Change that below, or they have nothing extra to give.")}
                </span>
              )}
            </p>
          </div>
          <Switch
            id="agents-sell-extra"
            aria-describedby="agents-sell-extra-hint"
            checked={agentsCanSellExtra}
            onCheckedChange={setAgentsCanSellExtra}
          />
        </div>

        <ModeChoice
          idPrefix="extra-load"
          title={t("When an agent loads more than the order")}
          options={EXTRA_LOAD_OPTIONS}
          value={extraLoadMode}
          onChange={setExtraLoadMode}
        />
        <ModeChoice
          idPrefix="agent-complete"
          title={t("When an agent has delivered all or part of an order")}
          options={AGENT_COMPLETE_OPTIONS}
          value={agentCompleteMode}
          onChange={setAgentCompleteMode}
        />

        {hasDeliveryPro && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 max-w-md">
              <div>
                <Label htmlFor="sla-enabled">{t("Enable delivery SLA deadlines")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("When off, no promised-delivery deadline or delay is ever computed for new assignments.")}
                </p>
              </div>
              <Switch
                id="sla-enabled"
                checked={slaMinutes.enabled}
                onCheckedChange={(checked) => setSlaMinutes({ ...slaMinutes, enabled: checked })}
              />
            </div>

            {slaMinutes.enabled && (
              <div className="space-y-1.5">
                <Label>{t("SLA — minutes from assignment to promised delivery")}</Label>
                <div className="grid max-w-md grid-cols-3 gap-3">
                  {(["normal", "high", "urgent"] as const).map((priority) => (
                    <div key={priority} className="space-y-1">
                      <Label htmlFor={`sla-${priority}`} className="text-xs font-normal text-muted-foreground">
                        {t(priority)}
                      </Label>
                      <Input
                        id={`sla-${priority}`}
                        type="number"
                        min={1}
                        value={slaMinutes[priority]}
                        onChange={(e) => setSlaMinutes({ ...slaMinutes, [priority]: Number(e.target.value) || 1 })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <fieldset className="max-w-md space-y-4">
          <legend className="mb-3 font-medium">{t("Customers")}</legend>
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="customers-cancel">{t("Customers can cancel an order")}</Label>
              <p id="customers-cancel-hint" className="text-xs text-muted-foreground">
                {t("Only until the agent loads it. You and the agent get a notification.")}
              </p>
            </div>
            <Switch
              id="customers-cancel"
              aria-describedby="customers-cancel-hint"
              checked={customersCanCancel}
              onCheckedChange={setCustomersCanCancel}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-days">{t("Days to report a faulty cylinder")}</Label>
            <Input
              id="report-days"
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={reportDays || ""}
              onChange={(e) => setReportDays(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              {t("Counted from the delivery. You can still enter a later one yourself, on the order.")}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customer-phone">{t("Phone number for customers (optional)")}</Label>
            <Input
              id="customer-phone"
              type="tel"
              maxLength={16}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("Your customers see it on their orders, with a call button.")}</p>
          </div>
        </fieldset>

        <Button className="h-11 max-sm:w-full" onClick={save} disabled={update.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}

function ModeChoice({
  idPrefix,
  title,
  options,
  value,
  onChange,
}: {
  idPrefix: string;
  title: string;
  options: typeof EXTRA_LOAD_OPTIONS;
  value: ExtraLoadMode;
  onChange: (next: ExtraLoadMode) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <Label id={`${idPrefix}-title`}>{title}</Label>
      <RadioGroup aria-labelledby={`${idPrefix}-title`} value={value} onValueChange={(v) => onChange(v as ExtraLoadMode)}>
        {options.map((option) => (
          <div key={option.value} className="flex items-start gap-2">
            <RadioGroupItem id={`${idPrefix}-${option.value}`} value={option.value} className="mt-0.5" />
            <Label htmlFor={`${idPrefix}-${option.value}`} className="block space-y-0.5 font-normal">
              <span className="block font-medium">{t(option.label)}</span>
              <span className="block text-xs text-muted-foreground">{t(option.description)}</span>
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}
