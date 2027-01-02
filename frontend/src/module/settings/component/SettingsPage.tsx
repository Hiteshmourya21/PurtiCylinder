"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import {
  Clock,
  Cylinder,
  HandCoins,
  ListChecks,
  Mail,
  Palette,
  QrCode,
  ReceiptText,
  Smartphone,
  Timer,
  Truck,
  Users,
} from "lucide-react";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { SectionPending } from "@/components/SectionPending";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration, Locale } from "@/types";
import { formatMoney } from "@/utils/format";
import { BrandingSettings } from "./BrandingSettings";
import { CylinderSettings } from "./CylinderSettings";
import { GstSettings } from "./GstSettings";
import { OrderQrCard } from "./OrderQrCard";
import { AgentSettings, CustomerSettings, DEFAULT_SLA, DeliveryTimeSettings } from "./OrderSettings";
import { PaymentSettings } from "./PaymentSettings";
import { ChoiceRow, InputRow, LinkRow, SettingsGroup } from "./SettingsRows";
import { ShiftsSettings } from "./ShiftsSettings";

const DAILY_SUMMARY_OPTIONS: { value: "off" | Locale; label: string; description?: string }[] = [
  { value: "off", label: "Off" },
  { value: "en", label: "In English", description: "Yesterday's deliveries, money, udhar and low stock, every morning." },
  { value: "hi", label: "In Hindi" },
];

interface SettingsSubPage {
  title: string;
  content: ReactNode;
}

/** The pages behind the rows, by their name in the URL. */
function pagesFor(config: AgencyConfiguration): Record<string, SettingsSubPage> {
  return {
    cylinders: { title: "Cylinders and prices", content: <CylinderSettings config={config} /> },
    agents: { title: "What agents can do", content: <AgentSettings config={config} /> },
    customers: { title: "What customers can do", content: <CustomerSettings config={config} /> },
    "order-qr": { title: "Order QR and link", content: <OrderQrCard agencyName={config.agency.name} /> },
    upi: { title: "UPI payments", content: <PaymentSettings config={config} /> },
    gst: { title: "GST invoices", content: <GstSettings config={config} /> },
    ...(config.features.deliveryPro
      ? { times: { title: "Delivery time", content: <DeliveryTimeSettings config={config} /> } }
      : {}),
    ...(config.features.whiteLabel ? { branding: { title: "Branding", content: <BrandingSettings /> } } : {}),
    ...(config.features.managingPro ? { shifts: { title: "Shifts", content: <ShiftsSettings /> } } : {}),
  };
}

export function SettingsPage() {
  const { t } = useTranslation();
  const requested = useSearchParams().get("page");
  const { data: config, isLoading, refetch } = useAgencyConfigurationApi();
  const pages = config ? pagesFor(config) : {};
  // In the URL, so the phone's back button goes back to the list.
  const page = requested && Object.hasOwn(pages, requested) ? pages[requested] : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={page ? t(page.title) : t("Settings")}
        help={TUTORIALS.admin.settings}
        back={page ? { href: "/admin/settings", label: t("Settings") } : undefined}
      />
      <div className="max-w-2xl space-y-5">
        {!config ? (
          <SectionPending query={{ isLoading, refetch }} />
        ) : page ? (
          <div key={requested} className="space-y-5">
            {page.content}
          </div>
        ) : (
          <SettingsList config={config} />
        )}
      </div>
    </div>
  );
}

function SettingsList({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const { businessConfig: saved, features } = config;
  const onOff = (isOn: boolean) => (isOn ? t("On") : t("Off"));
  const to = (page: string) => `/admin/settings?page=${page}`;

  return (
    <>
      <SettingsGroup title={t("Agency")}>
        <LinkRow
          icon={Cylinder}
          href={to("cylinders")}
          title={t("Cylinders and prices")}
          detail={saved.cylinderTypes.map((type) => `${type} kg`).join(", ")}
        />
        <ChoiceRow
          icon={Mail}
          title={t("Daily summary by email")}
          value={saved.dailySummaryEmail ?? "off"}
          options={DAILY_SUMMARY_OPTIONS}
          toPatch={(value) => ({ dailySummaryEmail: value === "off" ? null : value })}
        />
      </SettingsGroup>

      <SettingsGroup title={t("Orders")}>
        <LinkRow
          icon={Truck}
          href={to("agents")}
          title={t("What agents can do")}
          detail={t("Take, complete, extra cylinders")}
        />
        <LinkRow
          icon={Users}
          href={to("customers")}
          title={t("What customers can do")}
          detail={t("Cancel, report, call you")}
        />
        {features.deliveryPro && (
          <LinkRow
            icon={Timer}
            href={to("times")}
            title={t("Delivery time")}
            detail={onOff((saved.defaultSlaMinutes ?? DEFAULT_SLA).enabled)}
          />
        )}
        <LinkRow
          icon={QrCode}
          href={to("order-qr")}
          title={t("Order QR and link")}
          detail={t("Stickers for your cylinders")}
        />
      </SettingsGroup>

      <SettingsGroup title={t("Payments")}>
        {(features.udharManagement ?? true) && (
          <InputRow
            icon={HandCoins}
            title={t("Udhar limit for new customers")}
            detail={formatMoney(saved.defaultUdharLimit)}
            value={String(saved.defaultUdharLimit)}
            hint={t("In ₹. You can change it for each customer.")}
            inputProps={{ type: "number", inputMode: "decimal", min: 0, step: "any" }}
            toPatch={(text) => {
              const limit = Number(text);
              if (text === "" || !(limit >= 0)) return t("Enter an amount, 0 or more.");
              return { defaultUdharLimit: limit };
            }}
          />
        )}
        <LinkRow icon={Smartphone} href={to("upi")} title={t("UPI payments")} detail={saved.upiId || t("Not set")} />
        <LinkRow icon={ReceiptText} href={to("gst")} title={t("GST invoices")} detail={onOff(!!saved.gst)} />
      </SettingsGroup>

      <SettingsGroup title={t("More")}>
        {features.whiteLabel && (
          <LinkRow icon={Palette} href={to("branding")} title={t("Branding")} detail={t("Your colour in the app")} />
        )}
        {features.managingPro && (
          <LinkRow icon={Clock} href={to("shifts")} title={t("Shifts")} detail={t("Working hours of your agents")} />
        )}
        <LinkRow icon={ListChecks} href="/admin/setup" title={t("Setup guide")} />
      </SettingsGroup>
    </>
  );
}
