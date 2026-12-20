import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AccountDeletionService } from './account-deletion.service';

/** Finishes a waiting deletion within a day of the last thing being settled. */
@Injectable()
export class AccountDeletionScheduler {
  private readonly logger = new Logger(AccountDeletionScheduler.name);

  constructor(private readonly accountDeletion: AccountDeletionService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async finishSettled(): Promise<void> {
    for (const userId of await this.accountDeletion.listWaitingUserIds()) {
      try {
        if (await this.accountDeletion.finishIfSettled(userId)) {
          this.logger.log(`Deleted the account of ${userId}.`);
        }
      } catch (error) {
        // One failure must not hold up the rest; tomorrow's run tries again.
        this.logger.error(
          `Could not delete the account of ${userId}`,
          error instanceof Error ? error.stack : error,
        );
      }
    }
  }
}
