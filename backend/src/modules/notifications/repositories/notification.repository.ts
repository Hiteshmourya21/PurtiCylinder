import { Notification, NotificationType } from '../schemas/notification.schema';

export type NotificationRecord = Notification & { _id: string; createdAt?: Date };

export interface CreateNotificationData {
  agencyId: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedOrderId?: string | null;
  relatedCustomerId?: string | null;
  requestRef?: string | null;
}

export interface NotificationRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateNotificationData): Promise<NotificationRecord>;
  countByRecipient(recipientId: string): Promise<number>;
  /** Oldest-first ids beyond `keep` for this recipient — used to enforce the per-recipient cap. */
  findStaleIds(recipientId: string, keep: number): Promise<string[]>;
  deleteByIds(ids: string[]): Promise<void>;
  /** Everything sent to this person, and everything sent to others that is linked to them. */
  deleteForUser(agencyId: string, userId: string): Promise<void>;
  listForRecipient(
    recipientId: string,
    params: { page: number; limit: number; unreadOnly?: boolean; exceptRefs?: string[] },
  ): Promise<{ data: NotificationRecord[]; total: number }>;
  countUnread(recipientId: string, exceptRefs?: string[]): Promise<number>;
  markRead(recipientId: string, id: string): Promise<void>;
  markAllRead(recipientId: string): Promise<void>;
}

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');
