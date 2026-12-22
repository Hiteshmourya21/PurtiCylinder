import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { TaxInvoice } from '../schemas/tax-invoice.schema';

export type TaxInvoiceRecord = TaxInvoice;

export type CreateTaxInvoiceData = Omit<TaxInvoice, '_id' | 'number' | 'agency'> & {
  agencyId: string;
  numberPrefix: string;
};

export interface TaxInvoiceRepository {
  findByOrder(agencyId: string, orderId: string, ctx?: TransactionContext): Promise<TaxInvoiceRecord | null>;
  /**
   * Takes the next number of the financial year. Needs a transaction: the
   * numbers must have no gaps, so a failure has to give the number back.
   */
  create(data: CreateTaxInvoiceData, ctx: TransactionContext): Promise<TaxInvoiceRecord>;
  /** For account deletion. The rest of the invoice stays: it is the agency's tax record. */
  eraseBuyerGstin(agencyId: string, consumerId: string): Promise<void>;
}

export const TAX_INVOICE_REPOSITORY = Symbol('TAX_INVOICE_REPOSITORY');
