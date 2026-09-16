"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { printReport } from "@/utils/printReport";

export const REPORT_PRINT_AREA_ID = "intelligence-report-print-area";

export function ReportExportButtons({
  csvUrl,
  csvFilename,
  printTitle,
}: {
  csvUrl: string;
  csvFilename: string;
  printTitle: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <ExportCsvButton url={csvUrl} filename={csvFilename} />
      <Button variant="outline" onClick={() => printReport(REPORT_PRINT_AREA_ID, printTitle)}>
        <FileDown className="mr-1 h-4 w-4" />
        {t("Export PDF")}
      </Button>
    </div>
  );
}
