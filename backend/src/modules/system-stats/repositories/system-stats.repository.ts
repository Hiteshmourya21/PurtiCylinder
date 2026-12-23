export const SYSTEM_STATS_REPOSITORY = Symbol('SYSTEM_STATS_REPOSITORY');

export interface DatabaseSize {
  /** Before compression. */
  dataBytes: number;
  indexBytes: number;
  /** What the files take on the disk, compressed, with indexes. */
  diskBytes: number;
  records: number;
  collections: { name: string; records: number; bytes: number }[];
}

export interface AgencyRow {
  id: string;
  name: string;
  isActive: boolean;
  planName: string | null;
  createdAt: Date | null;
}

export interface OrderGroup {
  agencyId: string;
  status: string;
  count: number;
  today: number;
  thisMonth: number;
  value: number;
  collected: number;
}

/** Whole-system totals, across every agency. Only for the platform team: counts and sums, no personal data. */
export interface SystemStatsRepository {
  databaseSize(): Promise<DatabaseSize>;
  /** Without archived ones, like the Agencies page. */
  agencies(): Promise<AgencyRow[]>;
  /** Active accounts per role and agency. The udhar includes people whose login is switched off. */
  users(): Promise<{ agencyId: string | null; role: string; count: number; udhar: number }[]>;
  orders(dayStart: Date, monthStart: Date): Promise<OrderGroup[]>;
  /** Per Indian calendar month (YYYY-MM). Cancelled orders are left out. */
  ordersByMonth(from: Date): Promise<{ month: string; orders: number }[]>;
  cylindersDelivered(): Promise<number>;
  godowns(): Promise<{ count: number; full: number; empty: number }>;
}
