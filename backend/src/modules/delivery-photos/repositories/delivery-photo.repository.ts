export const DELIVERY_PHOTO_REPOSITORY = Symbol('DELIVERY_PHOTO_REPOSITORY');

export interface DeliveryPhotoRecord {
  _id: string;
  createdAt: Date;
}

export interface PhotoTotals {
  count: number;
  bytes: number;
}

export interface DeliveryPhotoRepository {
  /** Hidden, and due for removal at `removeAt` unless markUploaded() comes first. */
  createHidden(photo: {
    id: string;
    agencyId: string;
    orderId: string;
    customerId: string;
    agentId: string;
    removeAt: Date;
  }): Promise<void>;
  markUploaded(id: string, bytes: number): Promise<void>;
  listForOrder(agencyId: string, orderId: string): Promise<DeliveryPhotoRecord[]>;
  /** Hides them now. Returns how many. */
  hideForCustomer(agencyId: string, customerId: string): Promise<number>;
  /** Of every agency. */
  hideOlderThan(date: Date): Promise<number>;
  listDueForRemoval(limit: number): Promise<string[]>;
  deleteMany(ids: string[]): Promise<void>;
  /** Of every agency, without the hidden ones. `before` limits it to older photos. */
  totals(before?: Date): Promise<PhotoTotals>;
  countDueForRemoval(): Promise<number>;
}
