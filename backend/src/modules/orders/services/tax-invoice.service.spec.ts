import { TaxInvoiceService } from './tax-invoice.service';

const gst = {
  gstin: '27AAPFU0939F1ZV',
  legalName: 'Purti Gas',
  address: 'Pune',
  invoicePrefix: 'INV',
  rates: [{ cylinderType: '19', hsn: '271119', ratePercent: 18 }],
};
const completed = {
  _id: 'o1',
  agency: 'ag1',
  consumer: 'c1',
  status: 'completed',
  originQuantity: { '19': 2 },
  unitPrices: { '19': 1180 },
  totalAmount: 2360,
};

function build({
  order = completed as any,
  config = { gst } as any,
  consumer = {},
  issued = null as any,
} = {}) {
  const invoices = {
    findByOrder: jest.fn(async () => issued),
    create: jest.fn(async (data: any) => ({ number: 'INV/26-27/000001', ...data })),
    eraseBuyerGstin: jest.fn(),
  };
  const service = new TaxInvoiceService(
    invoices as any,
    { findById: jest.fn(async () => order) } as any,
    { findByIdOrThrow: jest.fn(async () => ({ config })) } as any,
    { findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'c1', ...consumer })) } as any,
    { runInTransaction: (work: any) => work('ctx') } as any,
  );
  return { service, invoices };
}

describe('TaxInvoiceService', () => {
  it("freezes the seller's details and splits CGST and SGST for the agency's own state", async () => {
    const { service, invoices } = build();
    await service.issue('ag1', 'o1');
    expect(invoices.create).toHaveBeenCalledWith(
      expect.objectContaining({
        seller: { legalName: 'Purti Gas', gstin: gst.gstin, address: 'Pune', stateCode: '27' },
        buyerGstin: null,
        buyerStateCode: '27',
        totals: { taxableValue: 2000, cgst: 180, sgst: 180, igst: 0, total: 2360 },
      }),
      'ctx',
    );
  });

  it('charges IGST when the customer is supplied in another state', async () => {
    const { service, invoices } = build({ consumer: { gstStateCode: '29' } });
    await service.issue('ag1', 'o1');
    expect(invoices.create.mock.calls[0][0].totals).toMatchObject({ cgst: 0, sgst: 0, igst: 360 });
  });

  it('never issues a second invoice for an order', async () => {
    const { service, invoices } = build({ issued: { number: 'INV/26-27/000007' } });
    expect((await service.issue('ag1', 'o1')).number).toBe('INV/26-27/000007');
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it.each([
    ['gst_off', { config: { gst: null } }],
    ['not_completed', { order: { ...completed, status: 'delivered' } }],
    ['rate_missing', { order: { ...completed, originQuantity: { '19': 1, '5': 1 } } }],
    ['no_prices', { order: { ...completed, unitPrices: undefined } }],
    ['nothing_charged', { order: { ...completed, totalAmount: 0 } }],
  ])('says %s, and completing the order still works', async (blockedBy, options) => {
    const { service, invoices } = build(options as any);
    const order = (options as any).order ?? completed;
    expect(await service.getForOrder('ag1', order)).toEqual({ invoice: null, blockedBy });
    expect(await service.issueIfPossible('ag1', order, 'ctx' as any)).toBeNull();
    expect(invoices.create).not.toHaveBeenCalled();
    await expect(service.issue('ag1', 'o1')).rejects.toMatchObject({
      response: { code: 'TAX_INVOICE_NOT_POSSIBLE' },
    });
  });

  it("refuses another agency's order", async () => {
    const { service, invoices } = build();
    await expect(service.issue('ag2', 'o1')).rejects.toMatchObject({
      response: { code: 'ORDER_NOT_IN_AGENCY' },
    });
    expect(invoices.create).not.toHaveBeenCalled();
  });
});
