import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { AgentActivityEvent, AgentActivityEventDocument } from '../schemas/agent-activity-event.schema';
import { AgentActivityEventRepository, CreateActivityEventData } from './agent-activity-event.repository';

@Injectable()
export class MongooseAgentActivityEventRepository implements AgentActivityEventRepository {
  constructor(
    @InjectModel(AgentActivityEvent.name) private readonly model: Model<AgentActivityEventDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateActivityEventData) {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.AGENT_ACTIVITY_EVENT, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      user: data.userId,
      type: data.type,
      at: data.at,
      relatedOrder: data.relatedOrderId ?? null,
    });
    return created.toObject();
  }

  async createMany(data: CreateActivityEventData[]): Promise<void> {
    if (data.length === 0) return;
    const docs = await Promise.all(
      data.map(async (d) => ({
        _id: await this.idGenerator.generateId(ENTITY_CODES.AGENT_ACTIVITY_EVENT, d.agencyId),
        agency: d.agencyId,
        user: d.userId,
        type: d.type,
        at: d.at,
        relatedOrder: d.relatedOrderId ?? null,
      })),
    );
    await this.model.insertMany(docs);
  }

  async deleteForUser(agencyId: string, userId: string): Promise<void> {
    await this.model.deleteMany({ agency: agencyId, user: userId });
  }

  listForUserInRange(agencyId: string, userId: string, from: Date, to: Date) {
    return this.model
      .find({ agency: agencyId, user: userId, at: { $gte: from, $lte: to } })
      .sort({ at: 1 })
      .lean();
  }
}
