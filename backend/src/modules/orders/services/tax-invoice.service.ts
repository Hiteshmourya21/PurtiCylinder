import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { ConflictAppException, NotFoundAppException } from '../../../common/exceptions/app.exception';
import {
  TransactionContext,
  UNIT_OF_WORK,
  UnitOfWork,
} from '../../../common/persistence/transaction.interface';
import { assertSameAgency } from '../../../common/utils/tenant.util';
import { AgenciesService } from '../../agencies/agencies.service';
import { UsersService } from '../../users/users.service';
import { buildInvoiceLines } from '../lib/tax-invoice';
import { ORDER_REPOSITORY, OrderRecord, OrderRepository } from '../repositories/order.repository';
import {
  TAX_INVOICE_REPOSITORY,
  TaxInvoiceRecord,
  TaxInvoiceRepository,
} from '../repositories/tax-invoice.repository';

type OrderToInvoice = Pick<OrderRecord, '_id' | 'status' | 'originQuantity' | 'unitPrices' | 'totalAmount'>;

/** Why a completed order can't have a tax invoice yet. */
export type TaxInvoiceBlocker =
  'gst_off' | 'not_completed' | 'rate_missing' | 'no_prices' | 'nothing_charged';

@Injectable()
export class TaxInvoiceService {
  constructor(
    @Inject(TAX_INVOICE_REPOSITORY) private readonly invoices: TaxInvoiceRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    private readonly agencies: AgenciesService,
    private readonly users: UsersService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  /** The caller has already checked that this person may see the order. */
  async getForOrder(
    agencyId: string,
    order: OrderToInvoice,
  ): Promise<{ invoice: TaxInvoiceRecord | null; blockedBy: TaxInvoiceBlocker | null }> {
    const invoice = await this.invoices.findByOrder(agencyId, order._id);
    if (invoice) return { invoice, blockedBy: null };
    return { invoice: null, blockedBy: await this.findBlocker(agencyId, order) };
  }

  /**
   * Called as an order is completed, in the same transaction. An agency without
   * GST, or a size without a rate, gets no invoice; the order still completes.
   */
  async issueIfPossible(
    agencyId: string,
    order: OrderRecord,
    ctx: TransactionContext,
  ): Promise<TaxInvoiceRecord | null> {
    if (await this.findBlocker(agencyId, order)) return null;
    const issued = await this.invoices.findByOrder(agencyId, order._id, ctx);
    if (issued) return issued;

    const [agency, consumer] = await Promise.all([
      this.agencies.findByIdOrThrow(agencyId),
      this.users.findByIdScopedOrThrow(order.consumer.toString(), agencyId),
    ]);
    const gst = agency.config.gst!;
    const stateCode = gst.gstin.slice(0, 2);
    const buyerStateCode = consumer.gstStateCode ?? stateCode;
    return this.invoices.create(
      {
        agencyId,
        numberPrefix: gst.invoicePrefix,
        order: order._id,
        consumer: consumer._id,
        issuedAt: new Date(),
        seller: { legalName: gst.legalName, gstin: gst.gstin, address: gst.address, stateCode },
        buyerGstin: consumer.gstin ?? null,
        buyerStateCode,
        ...buildInvoiceLines(order.originQuantity, order.unitPrices, gst.rates, buyerStateCode !== stateCode),
      },
      ctx,
    );
  }

  /** For an order that was completed before GST, or its size's rate, was set up. */
  async issue(agencyId: string, orderId: string): Promise<TaxInvoiceRecord> {
    return this.unitOfWork.runInTransaction(async (ctx) => {
      const order = await this.orders.findById(orderId, ctx);
      if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
      assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
      const invoice = await this.issueIfPossible(agencyId, order, ctx);
      if (!invoice) {
        throw new ConflictAppException(
          'TAX_INVOICE_NOT_POSSIBLE',
          'A tax invoice cannot be issued for this order. Check the GST details in Settings.',
        );
      }
      return invoice;
    });
  }

  eraseBuyer(agencyId: string, consumerId: string): Promise<void> {
    return this.invoices.eraseBuyerGstin(agencyId, consumerId);
  }

  private async findBlocker(agencyId: string, order: OrderToInvoice): Promise<TaxInvoiceBlocker | null> {
    const { config } = await this.agencies.findByIdOrThrow(agencyId);
    if (!config?.gst) return 'gst_off';
    if (order.status !== OrderStatus.COMPLETED) return 'not_completed';
    const types = Object.keys(order.originQuantity).filter((type) => order.originQuantity[type] > 0);
    if (types.some((type) => !config.gst!.rates.some((rate) => rate.cylinderType === type)))
      return 'rate_missing';
    // Orders from before each size's price was kept.
    if (types.some((type) => order.unitPrices?.[type] == null)) return 'no_prices';
    return order.totalAmount > 0 ? null : 'nothing_charged';
  }
}
