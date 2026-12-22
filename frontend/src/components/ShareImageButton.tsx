"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { imageSharing, shareAsImage } from "@/utils/shareImage";

/** Shares `children` as a picture. They are drawn off the screen, at a width that suits paper. */
export function ShareImageButton({ filename, children }: { filename: string; children: ReactNode }) {
  const { t } = useTranslation();
  const page = useRef<HTMLDivElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const way = imageSharing();

  useEffect(() => {
    if (!isBusy || !page.current) return;
    shareAsImage(page.current, filename)
      .catch(() => toast.error(t("The picture could not be made. Try Print / Save as PDF.")))
      .finally(() => setIsBusy(false));
  }, [isBusy, filename, t]);

  if (!way) return null;
  const Icon = way === "share" ? Share2 : Download;

  return (
    <>
      <Button variant="outline" size="sm" disabled={isBusy} onClick={() => setIsBusy(true)}>
        <Icon className="mr-1 h-4 w-4" />
        {isBusy ? t("Preparing...") : t(way === "share" ? "Share as picture" : "Download as picture")}
      </Button>
      {isBusy &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed top-0 left-[-10000px]">
            <div ref={page} className="w-[680px] bg-white">
              {children}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
