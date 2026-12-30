"use client";

import { LEDGER_ENTRY_LABEL } from "@/constant/ledger";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PeriodStatement } from "@/types";
import { formatDate, formatMoney } from "@/utils/format";
import { formatBalance } from "@/utils/khata";
import type { DateRange } from "./DateRangeFilter";

/** The page that is printed or shared. Black on white, whatever the theme. */
export function StatementLayout({
  statement,
  range,
  agencyName,
  customerName,
  customerPhone,
}: {
  statement: PeriodStatement;
  range: DateRange;
  agencyName: string;
  customerName: string;
  customerPhone?: string;
}) {
  const { t } = useTranslation();
  const { entries, openingBalance, closingBalance } = statement;
  const given = entries.reduce((sum, e) => sum + Math.max(0, e.amount), 0);
  const paid = entries.reduce((sum, e) => sum + Math.max(0, -e.amount), 0);
  const number = "py-2 pl-3 text-right tabular-nums whitespace-nowrap";

  return (
    <div className="mx-auto w-[680px] bg-white p-8 text-sm text-black print:w-full">
      <div className="flex items-start justify-between gap-6 border-b-2 border-gray-900 pb-4">
        <div>
          <h2 className="text-xl font-bold">{agencyName}</h2>
          <p className="mt-2 text-gray-600">{t("Customer")}</p>
          <p className="font-semibold">{customerName}</p>
          {customerPhone && <p className="text-gray-700">{customerPhone}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-bold">{t("Udhar Statement")}</p>
          <p>
            {formatDate(range.from)} – {formatDate(range.to)}
          </p>
        </div>
      </div>

      <table className="mt-4 w-full">
        <thead>
          <tr className="border-b border-gray-900 text-left">
            <th className="py-2">{t("Date")}</th>
            <th className="py-2 pl-3">{t("Details")}</th>
            <th className={number}>{t("Udhar")}</th>
            <th className={number}>{t("Payment")}</th>
            <th className={number}>{t("Balance")}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-gray-200">
            <td className="py-2 whitespace-nowrap">{formatDate(range.from)}</td>
            <td className="py-2 pl-3" colSpan={3}>
              {t("Opening balance")}
            </td>
            <td className={number}>{formatBalance(t, openingBalance)}</td>
          </tr>
          {entries.map((entry) => (
            <tr key={entry._id} className="border-b border-gray-200 align-top">
              <td className="py-2 whitespace-nowrap">{formatDate(entry.createdAt)}</td>
              <td className="py-2 pl-3 break-words">
                {t(LEDGER_ENTRY_LABEL[entry.type])}
                {entry.note && <p className="text-gray-600">{entry.note}</p>}
              </td>
              <td className={number}>{entry.amount > 0 && formatMoney(entry.amount)}</td>
              <td className={number}>{entry.amount < 0 && formatMoney(-entry.amount)}</td>
              <td className={number}>{formatBalance(t, entry.balanceAfter)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-b border-gray-900 font-semibold">
            <td className="py-2" colSpan={2}>
              {t("Total")}
            </td>
            <td className={number}>{formatMoney(given)}</td>
            <td className={number}>{formatMoney(paid)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      {entries.length === 0 && <p className="py-4 text-center text-gray-600">{t("No entries in these dates.")}</p>}

      <p className="mt-4 flex justify-between text-lg font-bold">
        <span>
          {t("Balance on")} {formatDate(range.to)}
        </span>
        <span className="tabular-nums">{formatBalance(t, closingBalance)}</span>
      </p>
    </div>
  );
}
