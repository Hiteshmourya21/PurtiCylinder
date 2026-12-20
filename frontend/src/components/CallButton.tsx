"use client";

import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export function CallButton({ phone }: { phone: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="outline">
      <a href={`tel:${phone.replace(/\s/g, "")}`}>
        <Phone className="mr-1 h-4 w-4" /> {t("Call")}
      </a>
    </Button>
  );
}
