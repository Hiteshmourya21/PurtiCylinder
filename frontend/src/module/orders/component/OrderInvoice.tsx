"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { UseQueryResult } from "@tanstack/react-query";
import { FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ShareImageButton } from "@/components/ShareImageButton";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatDateTime, formatMoney, refField, refName } from "@/utils/format";
import type { Order, TaxInvoiceState } from "@/types";
import { isInNativeShell } from "@/utils/nativeBridge";
import { printHtmlInNativeShell } from "@/utils/printReport";
import { TaxInvoiceLayout } from "./TaxInvoiceLayout";

function InvoiceLayout({ order, agencyName }: { order: Order; agencyName: string }) {
  const { t } = useTranslation();
  const consumerAddress = refField<string>(order.consumer, "address");
  const consumerPhone = refField<string>(order.consumer, "phone");
  const lineItems = Object.entries(order.originQuantity).filter(([, qty]) => qty > 0);
  const totalQty = lineItems.reduce((sum, [, qty]) => sum + qty, 0);
  // No per-line historical price is stored on the order (only the final
  // totalAmount) — this blended rate (totalAmount / totalQty, applied to
  // every line) is exact for the common single-cylinder-type order and, for
  // a mixed order, guarantees the line items still sum to the real total
  // rather than showing a mismatched subtotal.
  const blendedRate = totalQty > 0 ? order.totalAmount / totalQty : 0;
  const isPaid = order.amountRemaining === 0;

  return (
    <div className="mx-auto max-w-2xl bg-white text-black">
      <div className="border-b-4 border-gray-900 px-10 pt-10 pb-6">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{agencyName || t("Gas Agency")}</h2>
            <p className="mt-1 text-xs text-gray-500">{t("Commercial Cylinder Supply")}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold uppercase tracking-widest text-gray-800">
              {t(isPaid ? "Invoice" : "Receipt")}
            </p>
            <p className="mt-1 font-mono text-sm text-gray-600">#{order._id.slice(-6).toUpperCase()}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 px-10 py-6 text-sm">
        <div>
          <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t("Billed to")}</p>
          <p className="mt-1 font-medium">{refName(order.consumer)}</p>
          {consumerPhone && <p className="text-gray-600">{consumerPhone}</p>}
          {consumerAddress && <p className="text-gray-600">{consumerAddress}</p>}
        </div>
        <div className="text-right">
          <div className="grid grid-cols-2 gap-x-2 text-gray-600">
            <span className="text-right">{t("Invoice date")}:</span>
            <span className="text-right font-medium text-black">{formatDate(order.createdAt)}</span>
            <span className="text-right">{t("Status")}:</span>
            <span className="text-right font-medium text-black capitalize">
              {t(order.status.replace("-", " "))}
            </span>
            <span className="text-right">{t("Payment")}:</span>
            <span className="text-right font-medium text-black capitalize">
              {t(order.paymentStatus.replace("-", " "))}
            </span>
          </div>
        </div>
      </div>

      <div className="px-10">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y-2 border-gray-900 text-left text-xs tracking-wide text-gray-600 uppercase">
              <th className="py-2 font-semibold">{t("Description")}</th>
              <th className="py-2 text-right font-semibold">{t("Qty")}</th>
              <th className="py-2 text-right font-semibold">{t("Rate")}</th>
              <th className="py-2 text-right font-semibold">{t("Amount")}</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-4 text-gray-500">
                  {t("No line items")}
                </td>
              </tr>
            ) : (
              lineItems.map(([type, qty]) => (
                <tr key={type} className="border-b border-gray-200">
                  <td className="py-2.5">
                    {type}kg {t("Cylinder")}
                  </td>
                  <td className="py-2.5 text-right">{qty}</td>
                  <td className="py-2.5 text-right">{formatMoney(blendedRate)}</td>
                  <td className="py-2.5 text-right font-medium">{formatMoney(blendedRate * qty)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="flex justify-end py-4">
          <div className="w-64 space-y-1.5 text-sm">
            <div className="flex justify-between text-base font-bold">
              <span>{t("Total")}</span>
              <span>{formatMoney(order.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>{t("Amount Paid")}</span>
              <span>{formatMoney(order.amountCollected)}</span>
            </div>
            <div
              className={`flex justify-between border-t-2 border-gray-900 pt-1.5 text-base font-bold ${
                order.amountRemaining > 0 ? "text-red-700" : ""
              }`}
            >
              <span>{t("Balance Due")}</span>
              <span>{formatMoney(order.amountRemaining)}</span>
            </div>
          </div>
        </div>
      </div>

      {order.paymentHistory.length > 0 && (
        <div className="border-t border-gray-200 px-10 py-4 text-sm">
          <p className="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">{t("Payment history")}</p>
          {order.paymentHistory.map((p, i) => (
            <div key={i} className="flex justify-between border-b border-gray-100 py-1.5 text-gray-700">
              <span>
                {formatDateTime(p.collectedAt)} · {t(p.method)}
                {p.receiptNumber ? ` · ${t("Receipt")} ${p.receiptNumber}` : ""}
              </span>
              <span className="font-medium text-black">{formatMoney(p.amount)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-gray-200 px-10 py-6 text-center text-xs text-gray-400">
        <p>{t("This is a system-generated invoice and does not require a signature.")}</p>
        <p className="mt-1">
          {t("Thank you for your business")} — {agencyName}
        </p>
      </div>
    </div>
  );
}

// Invoices are never stored on the backend — this renders the same order data
// the page already has, on demand, and hands the browser's own print dialog
// (Save as PDF) the job of producing a file.
export function OrderInvoice({
  order,
  agencyName = "",
  tax,
  onIssue,
  issuing = false,
}: {
  order: Order;
  agencyName?: string;
  // For a completed order: its GST invoice, or why there is none.
  tax?: Pick<UseQueryResult<TaxInvoiceState>, "data" | "isPending" | "isError" | "refetch">;
  // Owner only: gives an older order its invoice.
  onIssue?: () => void;
  issuing?: boolean;
}) {
  const { t } = useTranslation();
  const invoice = tax?.data?.invoice;
  const blockedBy = tax?.data?.blockedBy;
  const page = invoice ? (
    <TaxInvoiceLayout invoice={invoice} order={order} />
  ) : (
    <InvoiceLayout order={order} agencyName={agencyName} />
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    function cleanup() {
      document.body.classList.remove("printing-invoice");
      setPrinting(false);
    }
    window.addEventListener("afterprint", cleanup);
    return () => window.removeEventListener("afterprint", cleanup);
  }, []);

  function handlePrint() {
    setPrinting(true);
  }

  useEffect(() => {
    if (!printing) return;
    const root = document.getElementById("invoice-print-root");
    // In the Android app shell window.print() is a no-op — hand the rendered
    // invoice markup (portal below) to the native print dialog instead.
    if (root && isInNativeShell()) {
      const timer = setTimeout(() => {
        printHtmlInNativeShell(root.innerHTML, t("Invoice / Receipt"));
        setPrinting(false);
      }, 0);
      return () => clearTimeout(timer);
    }
    document.body.classList.add("printing-invoice");
    const timer = setTimeout(() => window.print(), 50);
    return () => clearTimeout(timer);
  }, [printing, t]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {invoice ? `${t("Tax invoice")} ${invoice.number}` : t("Invoice / Receipt")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {onIssue && tax?.data && !invoice && !blockedBy && (
          <>
            <p className="text-sm text-muted-foreground">
              {t("This order was completed before GST was set up. A tax invoice issued now gets today's date.")}
            </p>
            <Button size="sm" onClick={onIssue} disabled={issuing}>
              {t("Issue tax invoice")}
            </Button>
          </>
        )}
        {onIssue && blockedBy === "rate_missing" && (
          <p className="text-sm text-warn">
            {t("No tax invoice: a cylinder size on this order has no GST rate. Add it in Settings, then come back here.")}
          </p>
        )}
        {tax?.isPending ? (
          <Skeleton className="h-20 w-full" />
        ) : tax?.isError ? (
          <Button variant="outline" size="sm" onClick={() => tax.refetch()}>
            {t("The invoice did not load. Try again")}
          </Button>
        ) : (
          <>
            <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <FileText className="mr-1 h-4 w-4" /> {t("Preview")}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl">
                <DialogHeader>
                  <DialogTitle>{t("Invoice preview")}</DialogTitle>
                </DialogHeader>
                <div className="max-h-[70vh] overflow-auto rounded border">
                  {page}
                </div>
                <DialogFooter>
                  <Button onClick={handlePrint}>
                    <Printer className="mr-1 h-4 w-4" /> {t("Print / Save as PDF")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="mr-1 h-4 w-4" /> {t("Print / Save as PDF")}
            </Button>
            <ShareImageButton filename={`invoice-${(invoice?.number ?? order._id.slice(-6)).replace(/[^\w-]/g, "-")}`}>
              {page}
            </ShareImageButton>
          </>
        )}
      </CardContent>

      {printing &&
        createPortal(
          <div id="invoice-print-root" className="hidden">
            {page}
          </div>,
          document.body,
        )}
    </Card>
  );
}
