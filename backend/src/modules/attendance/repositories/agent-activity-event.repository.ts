import { AgentActivityEvent, AgentActivityEventType } from '../schemas/agent-activity-event.schema';

export type AgentActivityEventRecord = AgentActivityEvent & { _id: string; createdAt?: Date };

export interface CreateActivityEventData {
  agencyId: string;
  userId: string;
  type: AgentActivityEventType;
  at: Date;
  relatedOrderId?: string | null;
}

export interface AgentActivityEventRepository {
  create(data: CreateActivityEventData): Promise<AgentActivityEventRecord>;
  createMany(data: CreateActivityEventData[]): Promise<void>;
  deleteForUser(agencyId: string, userId: string): Promise<void>;
  /** Ascending, for building a day's activity timeline / app-active-minutes calculation. */
  listForUserInRange(
    agencyId: string,
    userId: string,
    from: Date,
    to: Date,
  ): Promise<AgentActivityEventRecord[]>;
}

export const AGENT_ACTIVITY_EVENT_REPOSITORY = Symbol('AGENT_ACTIVITY_EVENT_REPOSITORY');
