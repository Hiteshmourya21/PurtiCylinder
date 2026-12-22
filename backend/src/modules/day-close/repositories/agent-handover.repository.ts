import { FeedQuery } from '../../../common/utils/feed.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { AgentHandover } from '../schemas/agent-handover.schema';

export interface AgentHandoverRecord extends AgentHandover {
  createdAt?: Date;
}

/** `agent` and `settledBy` populated with their name. */
export interface AgentHandoverWithNames extends Omit<AgentHandoverRecord, 'agent' | 'settledBy'> {
  agent: { _id: string; name: string } | null;
  settledBy: { _id: string; name: string } | null;
}

export type SubmitHandoverData = Pick<
  AgentHandover,
  'agency' | 'agent' | 'declaredNotes' | 'declaredCash' | 'expectedCash'
>;

export type SettleHandoverData = Pick<
  AgentHandover,
  | 'agency'
  | 'agent'
  | 'date'
  | 'expectedCash'
  | 'countedNotes'
  | 'countedCash'
  | 'reason'
  | 'empties'
  | 'warehouse'
  | 'settledBy'
>;

export interface AgentHandoverRepository {
  /** Saves the agent's count. Sending again while it still waits replaces it. */
  submit(data: SubmitHandoverData): Promise<AgentHandoverRecord>;
  findWaiting(
    agencyId: string,
    agentId: string,
    ctx?: TransactionContext,
  ): Promise<AgentHandoverRecord | null>;
  listWaiting(agencyId: string): Promise<AgentHandoverRecord[]>;
  /** Settles the waiting handover when there is one, else records a new one. */
  settle(data: SettleHandoverData, ctx: TransactionContext): Promise<AgentHandoverRecord>;
  listSettled(
    agencyId: string,
    filters: { date?: string; agentId?: string; limit: number },
  ): Promise<AgentHandoverWithNames[]>;
  /** Newest first. A person's are the ones they handed over or counted. */
  listCounted(agencyId: string, query: FeedQuery): Promise<AgentHandoverWithNames[]>;
}

export const AGENT_HANDOVER_REPOSITORY = Symbol('AGENT_HANDOVER_REPOSITORY');
