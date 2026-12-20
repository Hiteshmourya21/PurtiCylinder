import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import {
  AccountDeletionRequest,
  AccountDeletionRequestDocument,
} from '../schemas/account-deletion-request.schema';
import {
  AccountDeletionRequestRecord,
  AccountDeletionRequestRepository,
  DeletionRequestDetails,
  DeletionRequestWithNames,
} from './account-deletion-request.repository';

const DUPLICATE_KEY = 11000;

@Injectable()
export class MongooseAccountDeletionRequestRepository implements AccountDeletionRequestRepository {
  constructor(
    @InjectModel(AccountDeletionRequest.name)
    private readonly model: Model<AccountDeletionRequestDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async open(data: DeletionRequestDetails) {
    const existing = await this.findWaiting(data.userId);
    if (existing) return { request: existing, isNew: false };
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ACCOUNT_DELETION_REQUEST, data.agencyId);
    try {
      const created = await this.model.create({
        _id,
        agency: data.agencyId,
        user: data.userId,
        role: data.role,
        requestedBy: data.requestedBy,
        requestedAt: new Date(),
      });
      return { request: created.toObject() as AccountDeletionRequestRecord, isNew: true };
    } catch (error) {
      // Two taps at once: the unique index let only one through.
      const other =
        (error as { code?: number }).code === DUPLICATE_KEY ? await this.findWaiting(data.userId) : null;
      if (!other) throw error;
      return { request: other, isNew: false };
    }
  }

  findWaiting(userId: string): Promise<AccountDeletionRequestRecord | null> {
    return this.model.findOne({ user: userId, status: 'waiting' }).lean();
  }

  findWaitingById(id: string): Promise<AccountDeletionRequestRecord | null> {
    return this.model.findOne({ _id: id, status: 'waiting' }).lean();
  }

  listWaiting(): Promise<AccountDeletionRequestRecord[]> {
    return this.model.find({ status: 'waiting' }).sort({ requestedAt: 1 }).lean();
  }

  listWaitingWithNames(limit: number): Promise<DeletionRequestWithNames[]> {
    return this.model
      .find({ status: 'waiting' })
      .sort({ requestedAt: 1 })
      .limit(limit)
      .populate('user', 'name')
      .populate('agency', 'name owner')
      .lean() as unknown as Promise<DeletionRequestWithNames[]>;
  }

  async finish(userId: string, status: 'done' | 'cancelled'): Promise<void> {
    await this.model.updateOne(
      { user: userId, status: 'waiting' },
      { $set: { status, finishedAt: new Date() } },
    );
  }
}
