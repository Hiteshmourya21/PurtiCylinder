import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { indiaDate, indiaDayStart } from '../../common/utils/india-date.util';
import { SYSTEM_STATS_REPOSITORY, SystemStatsRepository } from './repositories/system-stats.repository';

const MB = 1024 * 1024;
const MONTHS = 12;
const TOP_AGENCIES = 10;

const total = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((sum, row) => sum + pick(row), 0);

function totalsBy<T>(rows: T[], key: (row: T) => string, pick: (row: T) => number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const row of rows) result[key(row)] = (result[key(row)] ?? 0) + pick(row);
  return result;
}

/** The last 12 calendar months up to `today` (YYYY-MM-DD), oldest first, as YYYY-MM. */
function lastMonths(today: string): string[] {
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: MONTHS }, (_, i) =>
    new Date(Date.UTC(year, month - MONTHS + i, 1)).toISOString().slice(0, 7),
  );
}

@Injectable()
export class SystemStatsService {
  private readonly logger = new Logger(SystemStatsService.name);

  constructor(
    @Inject(SYSTEM_STATS_REPOSITORY) private readonly stats: SystemStatsRepository,
    private readonly config: ConfigService,
  ) {}

  async get(now = new Date()) {
    const today = indiaDate(now);
    const monthStart = indiaDayStart(`${today.slice(0, 7)}-01`);
    const months = lastMonths(today);

    const [database, agencies, users, orders, byMonth, cylindersDelivered, godowns] = await Promise.all([
      this.database(),
      this.stats.agencies(),
      this.stats.users(),
      this.stats.orders(indiaDayStart(today), monthStart),
      this.stats.ordersByMonth(indiaDayStart(`${months[0]}-01`)),
      this.stats.cylindersDelivered(),
      this.stats.godowns(),
    ]);

    const kept = orders.filter((row) => row.status !== OrderStatus.CANCELLED);
    const ordersOf = totalsBy(orders, (row) => row.agencyId, (row) => row.count);
    const monthOf = totalsBy(orders, (row) => row.agencyId, (row) => row.thisMonth);
    const customersOf = totalsBy(
      users.filter((row) => row.role === Role.CONSUMER),
      (row) => row.agencyId ?? '',
      (row) => row.count,
    );
    const plans = totalsBy(agencies, (row) => row.planName ?? '', () => 1);

    return {
      checkedAt: now,
      database,
      agencies: {
        total: agencies.length,
        active: agencies.filter((row) => row.isActive).length,
        newThisMonth: agencies.filter((row) => row.createdAt && row.createdAt >= monthStart).length,
        // An empty name is an agency without a plan.
        byPlan: Object.entries(plans)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count),
        busiest: agencies
          .map(({ id, name }) => ({
            id,
            name,
            orders: ordersOf[id] ?? 0,
            ordersThisMonth: monthOf[id] ?? 0,
            customers: customersOf[id] ?? 0,
          }))
          .sort((a, b) => b.ordersThisMonth - a.ordersThisMonth || b.orders - a.orders)
          .slice(0, TOP_AGENCIES),
      },
      usersByRole: totalsBy(users, (row) => row.role, (row) => row.count),
      orders: {
        total: total(orders, (row) => row.count),
        today: total(orders, (row) => row.today),
        thisMonth: total(orders, (row) => row.thisMonth),
        byStatus: totalsBy(orders, (row) => row.status, (row) => row.count),
        byMonth: months.map((month) => ({
          month,
          orders: byMonth.find((row) => row.month === month)?.orders ?? 0,
        })),
      },
      money: {
        orderValue: total(kept, (row) => row.value),
        collected: total(orders, (row) => row.collected),
        udhar: total(users, (row) => row.udhar),
      },
      cylinders: { delivered: cylindersDelivered, full: godowns.full, empty: godowns.empty },
      godowns: godowns.count,
    };
  }

  // A database user may lack the right to read sizes. The totals are still worth showing.
  private async database() {
    try {
      const { collections, ...size } = await this.stats.databaseSize();
      const limitMb = this.config.get<number>('databaseSizeLimitMb') ?? 0;
      return {
        ...size,
        // MongoDB Atlas measures its free limit this way.
        usedBytes: size.dataBytes + size.indexBytes,
        limitBytes: limitMb > 0 ? limitMb * MB : null,
        collections: collections.sort((a, b) => b.bytes - a.bytes),
      };
    } catch (error) {
      this.logger.warn(`Could not read the database size: ${(error as Error).message}`);
      return null;
    }
  }
}
