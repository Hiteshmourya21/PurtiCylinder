import { isValidGstin } from '../../../common/utils/gst.util';
import { buildInvoiceLines, financialYear, invoiceNumber } from './tax-invoice';

const rates = [
  { cylinderType: '14.2', hsn: '271119', ratePercent: 5 },
  { cylinderType: '19', hsn: '271119', ratePercent: 18 },
];

describe('buildInvoiceLines', () => {
  it('takes the tax out of the price and splits it equally', () => {
    const { lines, totals } = buildInvoiceLines({ '19': 2 }, { '19': 1180 }, rates, false);
    expect(lines[0]).toMatchObject({
      quantity: 2,
      taxableValue: 2000,
      cgst: 180,
      sgst: 180,
      igst: 0,
      total: 2360,
    });
    expect(totals).toEqual({ taxableValue: 2000, cgst: 180, sgst: 180, igst: 0, total: 2360 });
  });

  it('charges IGST alone for another state', () => {
    const { totals } = buildInvoiceLines({ '19': 1 }, { '19': 1180 }, rates, true);
    expect(totals).toEqual({ taxableValue: 1000, cgst: 0, sgst: 0, igst: 180, total: 1180 });
  });

  it('always adds up to exactly what the customer owes', () => {
    const paise = (n: number) => Math.round(n * 100);
    for (let cents = 90000; cents < 100000; cents += 37) {
      const unit = cents / 100;
      const { lines, totals } = buildInvoiceLines(
        { '14.2': 3, '19': 1 },
        { '14.2': unit, '19': unit },
        rates,
        false,
      );
      expect(paise(totals.taxableValue) + paise(totals.cgst) + paise(totals.sgst)).toBe(cents * 4);
      expect(paise(totals.total)).toBe(cents * 4);
      expect(lines.every((line) => line.cgst === line.sgst)).toBe(true);
    }
  });
});

describe('invoice numbers', () => {
  it.each([
    ['2026-12-22T10:00:00Z', '26-27'],
    ['2027-03-31T18:29:00Z', '26-27'],
    // Already 1 April in India.
    ['2027-03-31T18:30:00Z', '27-28'],
  ])('%s is in the year %s', (at, year) => expect(financialYear(new Date(at))).toBe(year));

  it('stay within the 16 characters GST allows', () => {
    expect(invoiceNumber('INV', '26-27', 42)).toBe('INV/26-27/000042');
    expect(invoiceNumber('INV', '26-27', 42)).toHaveLength(16);
  });
});

describe('isValidGstin', () => {
  it('accepts a valid number', () => expect(isValidGstin('27AAPFU0939F1ZV')).toBe(true));
  it.each(['27AAPFU0939F1ZW', '27AAPFU0993F1ZV', '99AAPFU0939F1ZV', '27aapfu0939f1zv', '', null])(
    'refuses %s',
    (value) => expect(isValidGstin(value)).toBe(false),
  );
});
