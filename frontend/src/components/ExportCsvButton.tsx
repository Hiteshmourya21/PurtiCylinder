"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCsvDownload } from "@/hooks/utilities/useCsvDownload";

export function ExportCsvButton({ url, filename }: { url: string; filename: string }) {
  const { t } = useTranslation();
  const { download, isDownloading } = useCsvDownload();

  return (
    <Button variant="outline" onClick={() => download(url, filename)} disabled={isDownloading}>
      <Download className="mr-1 h-4 w-4" /> {t("Export CSV")}
    </Button>
  );
}
