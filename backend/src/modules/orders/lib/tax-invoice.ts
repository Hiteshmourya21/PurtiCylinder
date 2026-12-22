import { indiaDate } from '../../../common/utils/india-date.util';

export interface GstRate {
  cylinderType: string;
  hsn: string;
  ratePercent: number;
}

export interface TaxInvoiceTotals {
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface TaxInvoiceLine extends GstRate, TaxInvoiceTotals {
  quantity: number;
  /** What the customer pays for one, tax included. */
  unitPrice: number;
}

const toPaise = (rupees: number) => Math.round(rupees * 100);

const toRupees = (paise: TaxInvoiceTotals): TaxInvoiceTotals => ({
  taxableValue: paise.taxableValue / 100,
  cgst: paise.cgst / 100,
  sgst: paise.sgst / 100,
  igst: paise.igst / 100,
  total: paise.total / 100,
});

/**
 * Splits tax out of prices that already include it, so an invoice never
 * changes what the customer owes. Worked in paise; CGST and SGST are always
 * equal and each line adds up exactly.
 */
export function buildInvoiceLines(
  quantity: Record<string, number>,
  unitPrices: Record<string, number>,
  rates: GstRate[],
  interState: boolean,
): { lines: TaxInvoiceLine[]; totals: TaxInvoiceTotals } {
  const sum: TaxInvoiceTotals = { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
  const lines = Object.entries(quantity)
    .filter(([, qty]) => qty > 0)
    .map(([cylinderType, qty]) => {
      const { hsn, ratePercent } = rates.find((rate) => rate.cylinderType === cylinderType)!;
      const total = toPaise(unitPrices[cylinderType] * qty);
      const tax = (total * ratePercent) / (100 + ratePercent);
      const half = interState ? 0 : Math.round(tax / 2);
      const igst = interState ? Math.round(tax) : 0;
      const line = { taxableValue: total - 2 * half - igst, cgst: half, sgst: half, igst, total };
      for (const key of Object.keys(sum) as (keyof TaxInvoiceTotals)[]) sum[key] += line[key];
      return {
        cylinderType,
        hsn,
        ratePercent,
        quantity: qty,
        unitPrice: unitPrices[cylinderType],
        ...toRupees(line),
      };
    });
  return { lines, totals: toRupees(sum) };
}

/** India's financial year (April to March), as "26-27". */
export function financialYear(at: Date): string {
  const [year, month] = indiaDate(at).split('-').map(Number);
  const start = month >= 4 ? year : year - 1;
  return `${String(start % 100).padStart(2, '0')}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** "INV/26-27/000001": GST allows 16 characters, so a prefix has at most 3. */
export function invoiceNumber(prefix: string, year: string, sequence: number): string {
  return `${prefix}/${year}/${String(sequence).padStart(6, '0')}`;
}
