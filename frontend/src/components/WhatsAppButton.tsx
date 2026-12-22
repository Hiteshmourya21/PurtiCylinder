"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { whatsAppUrl } from "@/utils/whatsapp";

// Shows nothing when there is no message or no number WhatsApp could open. The
// new-tab link is what makes the Android shell hand it to the WhatsApp app
// (same as NavigateButton).
export function WhatsAppButton({
  phone,
  message,
  label = "WhatsApp",
  size = "default",
  variant = "outline",
  className,
}: {
  phone: string | null | undefined;
  message: string | null;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default";
  className?: string;
}) {
  const { t } = useTranslation();
  const href = message && whatsAppUrl(phone, message);
  if (!href) return null;

  return (
    <Button asChild size={size} variant={variant} className={className}>
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="mr-1 h-4 w-4" /> {t(label)}
      </a>
    </Button>
  );
}
