import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Role } from '../../common/enums/role.enum';
import { AppException, ConflictAppException } from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { OrdersService } from '../orders/orders.service';
import { AtTheDoorService } from '../orders/services/at-the-door.service';
import { PhotoStorageService, REMOVE_BATCH } from './photo-storage.service';
import { DELIVERY_PHOTO_REPOSITORY, DeliveryPhotoRepository } from './repositories/delivery-photo.repository';

/** Per order. One photo per visit is normal; a part delivery needs more than one visit. */
export const MAX_PHOTOS = 3;
const LINK_MS = 60 * 60_000;
/** An upload that has not finished by then never will. */
const UPLOAD_MS = 60 * 60_000;
/** The choices on the System page. */
export const CLEAN_UP_MONTHS = [1, 3, 6, 12];

const isJpeg = (file: Buffer) => file.length > 3 && file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;

function monthsAgo(months: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date;
}

@Injectable()
export class DeliveryPhotosService {
  private readonly logger = new Logger(DeliveryPhotosService.name);
  private removal: Promise<void> | null = null;

  constructor(
    @Inject(DELIVERY_PHOTO_REPOSITORY) private readonly photos: DeliveryPhotoRepository,
    private readonly storage: PhotoStorageService,
    private readonly orders: OrdersService,
    private readonly atTheDoor: AtTheDoorService,
  ) {}

  /** For whoever may open the order. `canAdd` is for the agent at the door. */
  async listForOrder(orderId: string, user: AuthenticatedUser) {
    if (!this.storage.isConfigured) return { canAdd: false, photos: [] };
    const agencyId = user.agencyId as string;
    await this.orders.getDetailForUser(orderId, agencyId, user);
    const photos = await this.photos.listForOrder(agencyId, orderId);
    const canAdd =
      user.role === Role.DELIVERY_AGENT &&
      photos.length < MAX_PHOTOS &&
      (await this.atTheDoor.check(agencyId, orderId, user.userId as string)).isAtTheDoor;
    const expiresAt = new Date(Date.now() + LINK_MS);
    return {
      canAdd,
      photos: photos.map(({ _id, createdAt }) => ({
        id: _id,
        takenAt: createdAt,
        url: this.storage.linkUntil(_id, expiresAt),
      })),
    };
  }

  async add(orderId: string, user: AuthenticatedUser, file?: Buffer): Promise<{ saved: true }> {
    const agencyId = user.agencyId as string;
    const agentId = user.userId as string;
    if (!this.storage.isConfigured) {
      throw new ConflictAppException('PHOTOS_NOT_AVAILABLE', 'Photos are not available.');
    }
    if (!file || !isJpeg(file)) {
      throw new AppException('PHOTO_INVALID', 'This is not a photo.', HttpStatus.BAD_REQUEST);
    }
    const { customerId, isAtTheDoor } = await this.atTheDoor.check(agencyId, orderId, agentId);
    if (!isAtTheDoor) {
      throw new ConflictAppException('PHOTO_TOO_LATE', 'A photo can be added only while you deliver.');
    }
    if ((await this.photos.listForOrder(agencyId, orderId)).length >= MAX_PHOTOS) {
      throw new ConflictAppException('PHOTO_LIMIT_REACHED', 'This order already has enough photos.');
    }

    // The record comes first. If the upload breaks off half-way, the record
    // still knows the picture, and the hourly removal deletes it.
    const id = randomUUID();
    await this.photos.createHidden({
      id,
      agencyId,
      orderId,
      customerId,
      agentId,
      removeAt: new Date(Date.now() + UPLOAD_MS),
    });
    await this.photos.markUploaded(id, await this.storage.upload(id, file));
    return { saved: true };
  }

  /** For an account deletion. The photos are hidden at once and deleted at Cloudinary right after. */
  async eraseForCustomer(agencyId: string, customerId: string): Promise<void> {
    if (await this.photos.hideForCustomer(agencyId, customerId)) this.startRemoval();
  }

  /** What the platform team sees. All agencies share the one Cloudinary account. */
  async getStorage() {
    const { isConfigured } = this.storage;
    const [usage, photos, waiting, older] = await Promise.all([
      isConfigured ? this.storage.usage() : null,
      this.photos.totals(),
      this.photos.countDueForRemoval(),
      Promise.all(
        CLEAN_UP_MONTHS.map(async (months) => ({ months, ...(await this.photos.totals(monthsAgo(months))) })),
      ),
    ]);
    return { isConfigured, usage, photos, waiting, older };
  }

  async cleanUp(months: number, actorId: string): Promise<{ removed: number }> {
    const removed = await this.photos.hideOlderThan(monthsAgo(months));
    this.logger.log(`${actorId} deleted ${removed} delivery photos older than ${months} months.`);
    if (removed) this.startRemoval();
    return { removed };
  }

  /** Also catches what Cloudinary refused before, and uploads that broke off. */
  @Cron(CronExpression.EVERY_HOUR)
  removeHidden(): Promise<void> {
    this.removal ??= this.removeInBatches().finally(() => {
      this.removal = null;
    });
    return this.removal;
  }

  /** Not awaited: thousands of photos take longer than a request should. */
  private startRemoval(): void {
    void this.removeHidden();
  }

  private async removeInBatches(): Promise<void> {
    if (!this.storage.isConfigured) return;
    try {
      for (;;) {
        const ids = await this.photos.listDueForRemoval(REMOVE_BATCH);
        if (ids.length === 0) return;
        await this.storage.remove(ids);
        await this.photos.deleteMany(ids);
      }
    } catch (error) {
      this.logger.error('Deleting photos stopped. It goes on within the hour.', error);
    }
  }
}
