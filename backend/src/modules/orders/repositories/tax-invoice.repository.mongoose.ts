import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { financialYear, invoiceNumber } from '../lib/tax-invoice';
import { TaxInvoice, TaxInvoiceDocument } from '../schemas/tax-invoice.schema';
import { CreateTaxInvoiceData, TaxInvoiceRecord, TaxInvoiceRepository } from './tax-invoice.repository';

@Injectable()
export class MongooseTaxInvoiceRepository implements TaxInvoiceRepository {
  constructor(
    @InjectModel(TaxInvoice.name) private readonly model: Model<TaxInvoiceDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  async findByOrder(agencyId: string, orderId: string, ctx?: TransactionContext) {
    const found = await this.model
      .findOne({ agency: agencyId, order: orderId })
      .session(unwrapSession(ctx) ?? null)
      .lean();
    return found && this.decrypt(found);
  }

  async create({ agencyId, numberPrefix, ...data }: CreateTaxInvoiceData, ctx: TransactionContext) {
    const session = unwrapSession(ctx);
    const year = financialYear(data.issuedAt);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.TAX_INVOICE, agencyId, session);
    const sequence = await this.idGenerator.nextInSeries(agencyId, `invoice:${year}`, session);
    const [invoice] = await this.model.create(
      [
        {
          ...data,
          _id,
          agency: agencyId,
          number: invoiceNumber(numberPrefix, year, sequence),
          buyerGstin: this.cipher.encrypt(data.buyerGstin),
        },
      ],
      { session },
    );
    return this.decrypt(invoice.toObject());
  }

  async eraseBuyerGstin(agencyId: string, consumerId: string): Promise<void> {
    await this.model.updateMany({ agency: agencyId, consumer: consumerId }, { $set: { buyerGstin: null } });
  }

  private decrypt(invoice: TaxInvoiceRecord): TaxInvoiceRecord {
    return { ...invoice, buyerGstin: (this.cipher.decrypt(invoice.buyerGstin) as string | null) ?? null };
  }
}
