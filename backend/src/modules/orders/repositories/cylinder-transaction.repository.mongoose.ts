import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { CylinderMovementType } from '../../../common/enums/ledger.enum';
import { CylinderTransaction, CylinderTransactionDocument } from '../schemas/cylinder-transaction.schema';
import {
  CreateCylinderTransactionData,
  CylinderTransactionRecord,
  CylinderTransactionRepository,
} from './cylinder-transaction.repository';

@Injectable()
export class MongooseCylinderTransactionRepository implements CylinderTransactionRepository {
  constructor(
    @InjectModel(CylinderTransaction.name) private readonly model: Model<CylinderTransactionDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(
    data: CreateCylinderTransactionData,
    ctx?: TransactionContext,
  ): Promise<CylinderTransactionRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_TRANSACTION, data.agencyId, session);
    const [txn] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          order: data.orderId ?? null,
          type: data.type,
          from: data.from,
          to: data.to,
          cylinders: data.cylinders,
        },
      ],
      { session },
    );
    return txn.toObject();
  }

  async getAgentStats(
    agencyId: string,
    agentId: string,
    dateRange?: { from?: string; to?: string },
  ): Promise<{ delivered: CylinderTransactionRecord[]; collected: CylinderTransactionRecord[] }> {
    const baseFilter: Record<string, unknown> = { agency: agencyId };
    const range = normalizeDateRange(dateRange?.from, dateRange?.to);
    if (range) baseFilter.createdAt = range;

    const [delivered, collected] = await Promise.all([
      this.model.find({ ...baseFilter, from: agentId, type: CylinderMovementType.DROP }).lean(),
      this.model.find({ ...baseFilter, to: agentId, type: CylinderMovementType.PICKUP }).lean(),
    ]);
    return { delivered, collected };
  }
}
