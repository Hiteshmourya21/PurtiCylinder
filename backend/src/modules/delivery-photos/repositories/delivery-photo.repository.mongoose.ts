import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { DeliveryPhoto, DeliveryPhotoDocument } from '../schemas/delivery-photo.schema';
import { DeliveryPhotoRecord, DeliveryPhotoRepository, PhotoTotals } from './delivery-photo.repository';

const VISIBLE = { removeAt: null };
const isDue = () => ({ removeAt: { $ne: null, $lte: new Date() } });

@Injectable()
export class MongooseDeliveryPhotoRepository implements DeliveryPhotoRepository {
  constructor(@InjectModel(DeliveryPhoto.name) private readonly model: Model<DeliveryPhotoDocument>) {}

  async createHidden({
    id,
    agencyId,
    orderId,
    customerId,
    agentId,
    removeAt,
  }: Parameters<DeliveryPhotoRepository['createHidden']>[0]): Promise<void> {
    await this.model.create({
      _id: id,
      agency: agencyId,
      order: orderId,
      consumer: customerId,
      takenBy: agentId,
      removeAt,
    });
  }

  async markUploaded(id: string, bytes: number): Promise<void> {
    await this.model.updateOne({ _id: id }, { $set: { bytes, removeAt: null } });
  }

  listForOrder(agencyId: string, orderId: string): Promise<DeliveryPhotoRecord[]> {
    return this.model
      .find({ agency: agencyId, order: orderId, ...VISIBLE }, { createdAt: 1 })
      .sort({ createdAt: 1 })
      .lean<DeliveryPhotoRecord[]>()
      .exec();
  }

  hideForCustomer(agencyId: string, customerId: string): Promise<number> {
    return this.hide({ agency: agencyId, consumer: customerId });
  }

  hideOlderThan(date: Date): Promise<number> {
    return this.hide({ createdAt: { $lt: date } });
  }

  private async hide(filter: FilterQuery<DeliveryPhotoDocument>): Promise<number> {
    const { modifiedCount } = await this.model.updateMany(
      { ...filter, ...VISIBLE },
      { $set: { removeAt: new Date() } },
    );
    return modifiedCount;
  }

  async listDueForRemoval(limit: number): Promise<string[]> {
    const photos = await this.model.find(isDue(), { _id: 1 }).limit(limit).lean().exec();
    return photos.map(({ _id }) => _id);
  }

  async deleteMany(ids: string[]): Promise<void> {
    await this.model.deleteMany({ _id: { $in: ids } });
  }

  async totals(before?: Date): Promise<PhotoTotals> {
    const [totals] = await this.model.aggregate<PhotoTotals>([
      { $match: { ...VISIBLE, ...(before ? { createdAt: { $lt: before } } : {}) } },
      { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: '$bytes' } } },
      { $project: { _id: 0 } },
    ]);
    return totals ?? { count: 0, bytes: 0 };
  }

  async countDueForRemoval(): Promise<number> {
    return this.model.countDocuments(isDue());
  }
}
