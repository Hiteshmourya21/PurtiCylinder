import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import {
  CylinderProblem,
  CylinderProblemDocument,
  CylinderProblemStatus,
} from '../schemas/cylinder-problem.schema';
import {
  CreateCylinderProblemData,
  CylinderProblemFilters,
  CylinderProblemRecord,
  CylinderProblemRepository,
} from './cylinder-problem.repository';

const OPEN = [CylinderProblemStatus.REPORTED, CylinderProblemStatus.ASSIGNED];

@Injectable()
export class MongooseCylinderProblemRepository implements CylinderProblemRepository {
  constructor(
    @InjectModel(CylinderProblem.name) private readonly model: Model<CylinderProblemDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateCylinderProblemData, ctx?: TransactionContext): Promise<CylinderProblemRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.CYLINDER_PROBLEM, data.agency);
    const [created] = await this.model.create([{ ...data, _id }], { session: unwrapSession(ctx) });
    return created.toObject();
  }

  findById(id: string): Promise<CylinderProblemRecord | null> {
    return this.model.findById(id).lean();
  }

  async list(agencyId: string, filters: CylinderProblemFilters) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.orderId) filter.order = filters.orderId;
    if (filters.customerId) filter.customer = filters.customerId;
    if (filters.agentId) filter.agent = filters.agentId;
    if (filters.status) filter.status = filters.status;
    const limit = Math.min(filters.limit ?? 50, 100);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(((filters.page ?? 1) - 1) * limit)
        .limit(limit)
        .populate('customer', 'name phone address location')
        .populate('agent', 'name phone')
        .lean<CylinderProblemRecord[]>(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  async countReported(agencyId: string, orderId: string, cylinderType: string, ctx?: TransactionContext) {
    const rows = await this.model
      .find({
        agency: agencyId,
        order: orderId,
        cylinderType,
        status: { $ne: CylinderProblemStatus.REJECTED },
      })
      .select('quantity')
      .session(unwrapSession(ctx) ?? null)
      .lean();
    return rows.reduce((sum, row) => sum + row.quantity, 0);
  }

  countOpen(agencyId: string, userId: string): Promise<number> {
    return this.model.countDocuments({
      agency: agencyId,
      status: { $in: OPEN },
      $or: [{ customer: userId }, { agent: userId }],
    });
  }

  updateIf(
    id: string,
    where: { status: CylinderProblemStatus[]; agent?: string },
    patch: Partial<CylinderProblemRecord>,
    ctx?: TransactionContext,
  ): Promise<CylinderProblemRecord | null> {
    return this.model
      .findOneAndUpdate(
        { _id: id, status: { $in: where.status }, ...(where.agent ? { agent: where.agent } : {}) },
        { $set: patch },
        { new: true, session: unwrapSession(ctx) },
      )
      .lean();
  }

  async eraseForCustomer(agencyId: string, customerId: string): Promise<void> {
    const mine = { agency: agencyId, customer: customerId };
    await this.model.updateMany(
      { ...mine, status: { $in: OPEN } },
      { $set: { status: CylinderProblemStatus.REJECTED } },
    );
    await this.model.updateMany(mine, { $set: { note: null, decisionNote: null, otp: null } });
  }
}
