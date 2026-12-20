import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { DemoRequest, DemoRequestDocument, DemoRequestStatus } from '../schemas/demo-request.schema';
import { DemoRequestDetails, DemoRequestRecord, DemoRequestRepository } from './demo-request.repository';

@Injectable()
export class MongooseDemoRequestRepository implements DemoRequestRepository {
  constructor(
    @InjectModel(DemoRequest.name) private readonly model: Model<DemoRequestDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  private encryptDetails(data: DemoRequestDetails) {
    return {
      ...data,
      name: this.cipher.encrypt(data.name),
      phone: this.cipher.encrypt(data.phone),
      phoneHash: this.cipher.blindIndex('phone', data.phone) as string,
    };
  }

  private toRecord({ phoneHash: _phoneHash, ...row }: DemoRequest): DemoRequestRecord {
    return {
      ...row,
      name: this.cipher.decrypt(row.name),
      phone: this.cipher.decrypt(row.phone),
      note: this.cipher.decrypt(row.note),
    };
  }

  async create(data: DemoRequestDetails): Promise<DemoRequestRecord> {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.DEMO_REQUEST);
    const created = await this.model.create({ _id, ...this.encryptDetails(data) });
    return this.toRecord(created.toObject());
  }

  async updateByPhone(
    data: DemoRequestDetails,
    statuses: DemoRequestStatus[],
  ): Promise<DemoRequestRecord | null> {
    const encrypted = this.encryptDetails(data);
    const row = await this.model
      .findOneAndUpdate(
        { phoneHash: encrypted.phoneHash, status: { $in: statuses } },
        { $set: encrypted },
        { new: true },
      )
      .lean();
    return row ? this.toRecord(row) : null;
  }

  async list(filters: { statuses?: DemoRequestStatus[]; page: number; limit: number }) {
    const filter = filters.statuses ? { status: { $in: filters.statuses } } : {};
    const [rows, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ requestedAt: -1 })
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data: rows.map((row) => this.toRecord(row)), total };
  }

  async update(
    id: string,
    patch: { status: DemoRequestStatus; note?: string | null; deleteAfter: Date | null },
  ): Promise<DemoRequestRecord | null> {
    const $set = {
      status: patch.status,
      deleteAfter: patch.deleteAfter,
      ...(patch.note === undefined ? {} : { note: this.cipher.encrypt(patch.note) }),
    };
    const row = await this.model.findByIdAndUpdate(id, { $set }, { new: true }).lean();
    return row ? this.toRecord(row) : null;
  }
}
