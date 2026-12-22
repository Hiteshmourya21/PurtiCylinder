"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, Download, Upload } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/KpiCard";
import { PageHeader } from "@/components/PageHeader";
import { useCustomerImportApi, useCustomerImportPreviewApi } from "@/hooks/api/users/useCustomerImportApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { isInNativeShell } from "@/utils/nativeBridge";
import type { CustomerImportPreview, CustomerImportResult } from "@/types";
import { ImportRowList } from "./ImportRowList";

const PROBLEMS_SHOWN = 50;
const READY_SHOWN = 10;

const SAMPLE = [
  ["Name", "Phone", "Area", "Address", "Udhar", "Email"],
  ["Ramesh Sharma", "9876543210", "Sector 4", "12 Station Road", "950", ""],
  ["Hotel Sai Palace", "9123456780", "Old Town", "Main Market", "", ""],
];

function downloadSample() {
  // The mark at the start makes Excel read Hindi correctly.
  const blob = new Blob(["\uFEFF" + SAMPLE.map((row) => row.join(",")).join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "customers-sample.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

export function CustomerImport() {
  const { t, tError } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const preview = useCustomerImportPreviewApi();
  const importing = useCustomerImportApi();

  const choose = (chosen: File) => {
    setFile(chosen);
    importing.reset();
    preview.mutate(chosen);
  };
  const startAgain = () => {
    setFile(null);
    preview.reset();
    importing.reset();
  };
  const error = importing.error ?? preview.error;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        back={{ href: "/admin/customers", label: t("Back to customers") }}
        title={t("Import customers")}
        description={t("Add your whole customer list from Excel in one go.")}
      />
      {importing.data ? (
        <ImportDone result={importing.data} onAgain={startAgain} />
      ) : (
        <>
          {!preview.data && <PrepareFile />}
          <Card>
            <CardHeader>
              <CardTitle>{file ? <span className="break-all">{file.name}</span> : t("2. Choose the file")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {t("Nothing is added until you check the list and press Import.")}
              </p>
              <FilePicker
                label={preview.isPending ? t("Checking the file...") : t(file ? "Choose another file" : "Choose CSV file")}
                disabled={preview.isPending || importing.isPending}
                primary={!file}
                onChoose={choose}
              />
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {error.statusCode === 413
                      ? t("This file is too large. Split it and import each part.")
                      : tError(error)}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
          {file && preview.data && (
            <PreviewResult
              preview={preview.data}
              isImporting={importing.isPending}
              onImport={() => importing.mutate(file)}
            />
          )}
        </>
      )}
    </div>
  );
}

function PrepareFile() {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("1. Prepare the file")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>
          {t(
            "Each customer is one line. Only the name and phone are needed; leave the rest empty if you don't have it.",
          )}
        </p>
        <div className="overflow-x-auto rounded-lg border" tabIndex={0} role="region" aria-label={t("Example")}>
          <table className="w-full whitespace-nowrap text-left text-xs">
            <tbody className="divide-y">
              {SAMPLE.map(([name, ...cells], i) => (
                <tr key={name} className={i === 0 ? "bg-muted font-medium" : undefined}>
                  {[name, ...cells].map((cell, j) => (
                    <td key={j} className="px-2.5 py-2">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{t("Udhar is what the customer owes you today. It becomes their opening balance.")}</p>
        <p>{t('In Excel, choose File, Save As, and then "CSV UTF-8".')}</p>
        {/* The Android app can't save a file made on the page yet (V2-62). */}
        {!isInNativeShell() && (
          <Button variant="outline" onClick={downloadSample}>
            <Download className="mr-1 h-4 w-4" /> {t("Download sample file")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function FilePicker({
  label,
  disabled,
  primary,
  onChoose,
}: {
  label: string;
  disabled: boolean;
  primary: boolean;
  onChoose: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {/* No `accept`: Android hides CSV files that another app gave a different type. */}
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          // Cleared so that the same file can be chosen again once it is fixed.
          event.target.value = "";
          if (chosen) onChoose(chosen);
        }}
      />
      <Button
        className="w-full sm:w-auto"
        variant={primary ? "default" : "outline"}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <Upload className="mr-1 h-4 w-4" /> {label}
      </Button>
    </>
  );
}

function PreviewResult({
  preview,
  isImporting,
  onImport,
}: {
  preview: CustomerImportPreview;
  isImporting: boolean;
  onImport: () => void;
}) {
  const { t } = useTranslation();
  const { rows, ready, freePlaces, ignoredColumns, udharIgnored } = preview;
  const problems = rows.filter((row) => row.problems.length > 0);
  const isOverLimit = freePlaces !== null && ready > freePlaces;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <KpiCard label={t("Ready to import")} value={ready} tone="success" />
        <KpiCard label={t("With a problem")} value={problems.length} tone={problems.length ? "destructive" : "default"} />
      </div>
      {ignoredColumns.length > 0 && (
        <Note>{t("These columns are not used: {{columns}}", { columns: ignoredColumns.join(", ") })}</Note>
      )}
      {udharIgnored && <Note>{t("Your plan doesn't include udhar, so the udhar column is left out.")}</Note>}
      {isOverLimit && (
        <Alert variant="destructive">
          <AlertDescription>
            {t(
              "Your plan has room for {{free}} more customers, and this file has {{ready}}. Upgrade your plan or use a shorter file.",
              { free: freePlaces, ready },
            )}
          </AlertDescription>
        </Alert>
      )}
      {ready > 0 && !isOverLimit && (
        <Button className="w-full" size="lg" disabled={isImporting} onClick={onImport}>
          {isImporting ? t("Importing... Keep this page open.") : t("Import {{count}} customers", { count: ready })}
        </Button>
      )}
      {problems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Lines with a problem")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="pb-1 text-sm text-muted-foreground">
              {t("These lines are left out. Fix them in the file and choose it again, or import the rest now.")}
            </p>
            <ImportRowList rows={problems} max={PROBLEMS_SHOWN} />
          </CardContent>
        </Card>
      )}
      {ready > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Ready to import")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ImportRowList rows={rows.filter((row) => row.problems.length === 0)} max={READY_SHOWN} />
          </CardContent>
        </Card>
      )}
    </>
  );
}

function ImportDone({ result, onAgain }: { result: CustomerImportResult; onAgain: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Card>
        <CardContent className="space-y-3 py-6 text-center">
          <CircleCheck className="mx-auto h-10 w-10 text-good" />
          <p className="text-lg font-semibold">{t("{{count}} customers added", { count: result.imported })}</p>
          <p className="text-sm text-muted-foreground">
            {t("You can take orders for them right away. To let someone order in the app, open their page and press Invite.")}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild>
              <Link href="/admin/customers">{t("See customers")}</Link>
            </Button>
            <Button variant="outline" onClick={onAgain}>
              {t("Import another file")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {result.skipped.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Not imported")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ImportRowList rows={result.skipped} max={PROBLEMS_SHOWN} />
          </CardContent>
        </Card>
      )}
    </>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="break-words text-sm text-muted-foreground">{children}</p>
);
