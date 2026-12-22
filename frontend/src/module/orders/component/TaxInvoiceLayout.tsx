import { GST_STATES, UTGST_STATES } from "@/constant/gst";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order, TaxInvoice } from "@/types";
import { formatDate, refField, refName } from "@/utils/format";

const rupees = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amount = (value: number) => rupees.format(value);

// Numbers and seller details come from the issued invoice and never change.
// The customer's name and address, and what is paid, come from the order.
export function TaxInvoiceLayout({ invoice, order }: { invoice: TaxInvoice; order: Order }) {
  const { t } = useTranslation();
  const { seller, totals } = invoice;
  const interState = invoice.buyerStateCode !== seller.stateCode;
  const stateTax = UTGST_STATES.includes(seller.stateCode) ? "UTGST" : "SGST";
  const buyerAddress = refField<string>(order.consumer, "address");
  const buyerPhone = refField<string>(order.consumer, "phone");
  const stateLabel = (code: string) => `${t(GST_STATES[code] ?? code)} (${code})`;
  const cell = "py-2 pl-3 text-right tabular-nums";

  return (
    // Wide enough for the tax columns; the preview scrolls sideways on a phone.
    <div className="mx-auto w-[680px] bg-white p-8 text-sm text-black print:w-full">
      <div className="flex items-start justify-between gap-6 border-b-2 border-gray-900 pb-4">
        <div className="max-w-sm">
          <h2 className="text-xl font-bold">{seller.legalName}</h2>
          <p className="whitespace-pre-line text-gray-700">{seller.address}</p>
          <p className="mt-1">
            GSTIN: <b>{seller.gstin}</b>
          </p>
          <p>
            {t("State")}: {stateLabel(seller.stateCode)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-bold uppercase">{t("Tax invoice")}</p>
          <p>
            {t("Invoice number")}: <b>{invoice.number}</b>
          </p>
          <p>
            {t("Invoice date")}: {formatDate(invoice.issuedAt)}
          </p>
          <p>
            {t("Order")}: #{order._id.slice(-6).toUpperCase()}
          </p>
        </div>
      </div>

      <div className="flex justify-between gap-6 py-4">
        <div className="max-w-sm">
          <p className="text-gray-600">{t("Billed to")}</p>
          <p className="font-semibold">{refName(order.consumer)}</p>
          {buyerAddress && <p className="text-gray-700">{buyerAddress}</p>}
          {buyerPhone && <p className="text-gray-700">{buyerPhone}</p>}
          {invoice.buyerGstin && (
            <p>
              GSTIN: <b>{invoice.buyerGstin}</b>
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-gray-600">{t("Place of supply")}</p>
          <p>{stateLabel(invoice.buyerStateCode)}</p>
        </div>
      </div>

      <table className="w-full">
        <thead>
          <tr className="border-y border-gray-900 text-xs">
            <th className="py-2 text-left">{t("Description")}</th>
            <th className="py-2 pl-3 text-left">HSN</th>
            <th className="py-2 pl-3 text-right">{t("Qty")}</th>
            <th className="py-2 pl-3 text-right">{t("Taxable value")}</th>
            <th className="py-2 pl-3 text-right">GST %</th>
            {interState ? (
              <th className="py-2 pl-3 text-right">IGST</th>
            ) : (
              <>
                <th className="py-2 pl-3 text-right">CGST</th>
                <th className="py-2 pl-3 text-right">{stateTax}</th>
              </>
            )}
            <th className="py-2 pl-3 text-right">{t("Amount")}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.cylinderType} className="border-b border-gray-200">
              <td className="py-2">
                {line.cylinderType}kg {t("Cylinder")}
                <span className="block text-xs text-gray-600">
                  ₹{amount(line.unitPrice)} {t("each, tax included")}
                </span>
              </td>
              <td className="py-2 pl-3">{line.hsn}</td>
              <td className={cell}>{line.quantity}</td>
              <td className={cell}>{amount(line.taxableValue)}</td>
              <td className={cell}>{line.ratePercent}</td>
              {interState ? (
                <td className={cell}>{amount(line.igst)}</td>
              ) : (
                <>
                  <td className={cell}>{amount(line.cgst)}</td>
                  <td className={cell}>{amount(line.sgst)}</td>
                </>
              )}
              <td className={cell}>{amount(line.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-b border-gray-900 font-bold">
            <td className="py-2" colSpan={3}>
              {t("Total")}
            </td>
            <td className={cell}>{amount(totals.taxableValue)}</td>
            <td />
            {interState ? (
              <td className={cell}>{amount(totals.igst)}</td>
            ) : (
              <>
                <td className={cell}>{amount(totals.cgst)}</td>
                <td className={cell}>{amount(totals.sgst)}</td>
              </>
            )}
            <td className={cell}>₹{amount(totals.total)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="flex items-end justify-between gap-6 pt-4">
        <div>
          <p>
            {t("Amount Paid")}: ₹{amount(order.amountCollected)}
          </p>
          <p>
            {t("Balance Due")}: ₹{amount(order.amountRemaining)}
          </p>
          <p className="mt-2 text-xs text-gray-600">{t("Tax payable on reverse charge: No")}</p>
        </div>
        <div className="text-right">
          <p>
            {t("For")} {seller.legalName}
          </p>
          <p className="mt-12 border-t border-gray-500 pt-1 text-xs">{t("Authorised signature")}</p>
        </div>
      </div>
    </div>
  );
}
