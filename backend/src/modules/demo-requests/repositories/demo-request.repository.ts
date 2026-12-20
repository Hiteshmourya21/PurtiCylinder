import { DemoRequest, DemoRequestStatus, OrdersPerDay } from '../schemas/demo-request.schema';

/** Decrypted. `phoneHash` never leaves the repository. */
export type DemoRequestRecord = Omit<DemoRequest, 'phoneHash'> & { createdAt?: Date; updatedAt?: Date };

export interface DemoRequestDetails {
  name: string;
  agencyName: string;
  phone: string;
  ordersPerDay: OrdersPerDay;
  source: 'web' | 'app';
  locale: 'en' | 'hi';
  requestedAt: Date;
}

export interface DemoRequestRepository {
  /** Generates its own _id internally. */
  create(data: DemoRequestDetails): Promise<DemoRequestRecord>;
  /** Overwrites the details of this phone's request in one of `statuses`. Null when there is none. */
  updateByPhone(data: DemoRequestDetails, statuses: DemoRequestStatus[]): Promise<DemoRequestRecord | null>;
  list(filters: {
    statuses?: DemoRequestStatus[];
    page: number;
    limit: number;
  }): Promise<{ data: DemoRequestRecord[]; total: number }>;
  update(
    id: string,
    patch: { status: DemoRequestStatus; note?: string | null; deleteAfter: Date | null },
  ): Promise<DemoRequestRecord | null>;
}

export const DEMO_REQUEST_REPOSITORY = Symbol('DEMO_REQUEST_REPOSITORY');
