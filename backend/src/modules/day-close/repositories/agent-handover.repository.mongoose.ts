import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { feedFilter, FeedQuery } from '../../../common/utils/feed.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { AgentHandover, AgentHandoverDocument, HandoverStatus } from '../schemas/agent-handover.schema';
import {
  AgentHandoverRecord,
  AgentHandoverRepository,
  AgentHandoverWithNames,
  SettleHandoverData,
  SubmitHandoverData,
} from './agent-handover.repository';

@Injectable()
export class MongooseAgentHandoverRepository implements AgentHandoverRepository {
  constructor(
    @InjectModel(AgentHandover.name) private readonly model: Model<AgentHandoverDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async submit(data: SubmitHandoverData): Promise<AgentHandoverRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.AGENT_HANDOVER, data.agency);
    const { agency, agent, ...count } = data;
    return this.model
      .findOneAndUpdate(
        { agency, agent, status: HandoverStatus.SUBMITTED },
        { $set: { ...count, submittedAt: new Date() }, $setOnInsert: { _id } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      )
      .lean();
  }

  findWaiting(
    agencyId: string,
    agentId: string,
    ctx?: TransactionContext,
  ): Promise<AgentHandoverRecord | null> {
    return this.model
      .findOne({ agency: agencyId, agent: agentId, status: HandoverStatus.SUBMITTED })
      .session(unwrapSession(ctx) ?? null)
      .lean();
  }

  listWaiting(agencyId: string): Promise<AgentHandoverRecord[]> {
    return this.model.find({ agency: agencyId, status: HandoverStatus.SUBMITTED }).lean();
  }

  async settle(data: SettleHandoverData, ctx: TransactionContext): Promise<AgentHandoverRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.AGENT_HANDOVER, data.agency);
    const { agency, agent, ...count } = data;
    return this.model
      .findOneAndUpdate(
        { agency, agent, status: HandoverStatus.SUBMITTED },
        { $set: { ...count, status: HandoverStatus.SETTLED, settledAt: new Date() }, $setOnInsert: { _id } },
        { new: true, upsert: true, setDefaultsOnInsert: true, session: unwrapSession(ctx) },
      )
      .lean();
  }

  listSettled(
    agencyId: string,
    filters: { date?: string; agentId?: string; limit: number },
  ): Promise<AgentHandoverWithNames[]> {
    return this.model
      .find({
        agency: agencyId,
        status: HandoverStatus.SETTLED,
        ...(filters.date && { date: filters.date }),
        ...(filters.agentId && { agent: filters.agentId }),
      })
      .sort({ settledAt: -1 })
      .limit(filters.limit)
      .populate('agent', 'name')
      .populate('settledBy', 'name')
      .lean() as unknown as Promise<AgentHandoverWithNames[]>;
  }

  listCounted(agencyId: string, query: FeedQuery): Promise<AgentHandoverWithNames[]> {
    return this.model
      .find({
        agency: agencyId,
        status: HandoverStatus.SETTLED,
        ...(query.personId && { $or: [{ agent: query.personId }, { settledBy: query.personId }] }),
        ...feedFilter('settledAt', query),
      })
      .sort({ settledAt: -1, _id: -1 })
      .limit(query.limit)
      .populate('agent', 'name')
      .populate('settledBy', 'name')
      .lean() as unknown as Promise<AgentHandoverWithNames[]>;
  }
}
