import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { Role } from '../../common/enums/role.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { UsersService } from '../users/users.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { IntelligenceActionsService } from '../intelligence/intelligence-actions.service';
import { DELIVERY_SLA_REPOSITORY, DeliverySlaRepository } from './repositories/delivery-sla.repository';

@Injectable()
export class DeliverySlaService {
  private readonly logger = new Logger(DeliverySlaService.name);

  constructor(
    @Inject(DELIVERY_SLA_REPOSITORY) private readonly deliverySla: DeliverySlaRepository,
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
    private readonly intelligenceActions: IntelligenceActionsService,
  ) {}

  private async assertDeliveryProEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'deliveryPro');
    if (!enabled) {
      throw new ConflictAppException(
        'DELIVERY_PRO_NOT_ON_PLAN',
        'Delivery Pro is not enabled for your agency. Ask your admin to add the Delivery Pro add-on.',
      );
    }
  }

  async getOpsSummary(agencyId: string) {
    await this.assertDeliveryProEnabled(agencyId);
    const [summary, agentWorkload] = await Promise.all([
      this.deliverySla.getOpsSummary(agencyId),
      this.deliverySla.getAgentWorkload(agencyId),
    ]);
    return { ...summary, agentWorkload };
  }

  /**
   * The delay-detection cron's per-agency worklist — every order past its
   * `promisedDeliveryBy` and not yet flagged: mark it, notify admins (the
   * DELIVERY_DELAYED notification type has existed since Communication Pro's
   * research but was dead code until now), and persist an InsightAction so
   * it also surfaces in the Action Center regardless of whether the agency
   * has Intelligence Pro — this collection is shared infrastructure, not
   * itself feature-gated (see premiumModules.md §4).
   */
  private async checkDelaysForAgency(agencyId: string): Promise<void> {
    const now = new Date();
    const delayed = await this.deliverySla.findDelayedUnflagged(agencyId, now);
    if (delayed.length === 0) return;

    const admins = await this.usersService.listByAgency(agencyId, Role.ADMIN);

    await Promise.all(
      delayed.map(async (order) => {
        await this.deliverySla.markDelayFlagged(order._id, now);

        if (admins.length > 0) {
          await this.notificationsService.createMany(
            admins.map((admin) => ({
              agencyId,
              recipientId: admin._id.toString(),
              type: NotificationType.DELIVERY_DELAYED,
              title: 'Delivery delayed',
              message: `An order (priority: ${order.priority}) has passed its promised delivery time.`,
              relatedOrderId: order._id,
            })),
          );
        }

        await this.intelligenceActions.persist(agencyId, now.toISOString().slice(0, 10), [
          {
            type: 'delivery_delayed',
            severity: order.priority === 'urgent' ? 'critical' : 'warning',
            message: `Order ${order._id} (priority: ${order.priority}) is past its promised delivery time.`,
            recommendedAction: 'Check on the assigned agent or reassign the order.',
            relatedEntityType: 'order',
            relatedEntityId: order._id,
          },
        ]);
      }),
    );

    this.logger.log(`Flagged ${delayed.length} delayed order(s) for agency ${agencyId}.`);
  }

  // Every 10 minutes, sweep every agency with the deliveryPro add-on active
  // — no Redis/Bull, single-instance cron, matches the rest of this
  // codebase's scheduling stance (see app.module.ts's ScheduleModule note).
  @Cron('*/10 * * * *')
  async sweepAllAgencies(): Promise<void> {
    const agencyIds = await this.agenciesService.listActiveAgencyIds();
    for (const agencyId of agencyIds) {
      try {
        const enabled = await this.agenciesService.hasFeature(agencyId, 'deliveryPro');
        if (!enabled) continue;
        await this.checkDelaysForAgency(agencyId);
      } catch (err) {
        // One agency's failure must never abort the sweep for the rest.
        this.logger.error(`SLA sweep failed for agency ${agencyId}`, err instanceof Error ? err.stack : err);
      }
    }
  }
}
