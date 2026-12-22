"use client";

import { QRCodeSVG } from "qrcode.react";
import { Copy, MessageCircle, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { orderLink } from "@/constant/orderLink";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { printReport } from "@/utils/printReport";
import { orderLinkMessage } from "@/utils/whatsapp";

const SHEET_ID = "order-qr-sheet";
const STICKERS_PER_SHEET = 8;

export function OrderQrCard({ agencyName }: { agencyName: string }) {
  const { t } = useTranslation();
  const link = orderLink();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("Link copied."));
    } catch {
      toast.error(t("Could not copy. Type the link by hand."));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Order QR and link")}</CardTitle>
        <CardDescription>
          {t("Customers scan it, sign in once, and get their last order ready to place again. Stick it on cylinders or share the link.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-xl border bg-white p-3">
          <QRCodeSVG value={link} size={144} level="Q" marginSize={2} title={t("Order QR code")} />
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto">
          <p className="break-all text-center text-sm text-muted-foreground sm:text-left">{link}</p>
          <Button onClick={() => printReport(SHEET_ID, t("Order QR stickers"))}>
            <Printer className="mr-1 h-4 w-4" /> {t("Print stickers")}
          </Button>
          <Button asChild variant="outline">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(orderLinkMessage(t, { link, agencyName }))}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="mr-1 h-4 w-4" /> {t("Send on WhatsApp")}
            </a>
          </Button>
          <Button variant="outline" onClick={copyLink}>
            <Copy className="mr-1 h-4 w-4" /> {t("Copy link")}
          </Button>
        </div>
      </CardContent>

      {/* One A4 sheet. Both languages, because the owner doesn't know who will scan it. */}
      <div id={SHEET_ID} className="hidden">
        <div className="grid grid-cols-2 gap-3 text-black">
          {Array.from({ length: STICKERS_PER_SHEET }, (_, i) => (
            <div
              key={i}
              className="flex h-[62mm] break-inside-avoid flex-col items-center justify-center gap-1 border border-dashed border-gray-400 p-2 text-center"
            >
              {/* Level Q still scans when part of the sticker is worn off. */}
              <QRCodeSVG value={link} size={128} level="Q" marginSize={2} />
              <p className="font-bold">{agencyName}</p>
              <p className="text-sm">Scan to order gas</p>
              <p className="text-sm">गैस ऑर्डर करने के लिए स्कैन करें</p>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
