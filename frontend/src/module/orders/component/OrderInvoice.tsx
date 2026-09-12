"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatDate, formatDateTime, formatMoney, refField, refName } from "@/utils/format";
import type { Order } from "@/types";

function InvoiceLayout({ order, agencyName }: { order: Order; agencyName: string }) {
  const consumerAddress = refField<string>(order.consumer, "address");
  const consumerPhone = refField<string>(order.consumer, "phone");
  const lineItems = Object.entries(order.originQuantity).filter(([, qty]) => qty > 0);

  return (
    <div className="mx-auto max-w-2xl space-y-6 bg-white p-8 text-black">
      <div className="flex items-start justify-between border-b pb-4">
        <div>
          <h2 className="text-xl font-bold">{agencyName}</h2>
          <p className="text-sm text-gray-500">Invoice / Receipt</p>
        </div>
        <div className="text-right text-sm">
          <p className="font-mono">#{order._id.slice(-6).toUpperCase()}</p>
          <p>{formatDate(order.createdAt)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="font-semibold">Billed to</p>
          <p>{refName(order.consumer)}</p>
          {consumerPhone && <p>{consumerPhone}</p>}
          {consumerAddress && <p>{consumerAddress}</p>}
        </div>
        <div className="text-right">
          <p className="font-semibold">Status</p>
          <p className="capitalize">{order.status.replace("-", " ")}</p>
          <p className="capitalize">{order.paymentStatus.replace("-", " ")}</p>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-2">Cylinder type</th>
            <th className="py-2 text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {lineItems.length === 0 ? (
            <tr>
              <td colSpan={2} className="py-2 text-gray-500">
                No line items
              </td>
            </tr>
          ) : (
            lineItems.map(([type, qty]) => (
              <tr key={type} className="border-b">
                <td className="py-2">{type} kg</td>
                <td className="py-2 text-right">{qty}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-56 space-y-1 text-sm">
          <div className="flex justify-between">
            <span>Total</span>
            <span>{formatMoney(order.totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Collected</span>
            <span>{formatMoney(order.amountCollected)}</span>
          </div>
          <div className="flex justify-between border-t pt-1 font-semibold">
            <span>Balance</span>
            <span>{formatMoney(order.amountRemaining)}</span>
          </div>
        </div>
      </div>

      {order.paymentHistory.length > 0 && (
        <div className="text-sm">
          <p className="mb-1 font-semibold">Payments</p>
          {order.paymentHistory.map((p, i) => (
            <div key={i} className="flex justify-between border-b py-1">
              <span>
                {formatDateTime(p.collectedAt)} · {p.method}
                {p.receiptNumber ? ` · ${p.receiptNumber}` : ""}
              </span>
              <span>{formatMoney(p.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Invoices are never stored on the backend — this renders the same order data
// the page already has, on demand, and hands the browser's own print dialog
// (Save as PDF) the job of producing a file.
export function OrderInvoice({ order }: { order: Order }) {
  const { t } = useTranslation();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const { data: config } = useAgencyConfigurationApi();
  const agencyName = config?.agency.name ?? "";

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
    document.body.classList.add("printing-invoice");
    const timer = setTimeout(() => window.print(), 50);
    return () => clearTimeout(timer);
  }, [printing]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Invoice / Receipt")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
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
            <div className="max-h-[70vh] overflow-y-auto rounded border">
              <InvoiceLayout order={order} agencyName={agencyName} />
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
      </CardContent>

      {printing &&
        createPortal(
          <div id="invoice-print-root" className="hidden">
            <InvoiceLayout order={order} agencyName={agencyName} />
          </div>,
          document.body,
        )}
    </Card>
  );
}
