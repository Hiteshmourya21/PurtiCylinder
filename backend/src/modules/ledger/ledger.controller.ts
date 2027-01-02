import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { toCsv } from '../../common/utils/csv.util';
import { LedgerService } from './ledger.service';
import { AgenciesService } from '../agencies/agencies.service';
import { LedgerAmountDto } from './dto/ledger-amount.dto';
import { CollectUdharDto, RepaymentDto } from './dto/repayment.dto';
import { StatementPeriodDto } from './dto/statement-period.dto';

@ApiTags('ledger')
@ApiBearerAuth()
@Controller('ledger')
export class LedgerController {
  constructor(
    private readonly ledgerService: LedgerService,
    private readonly agenciesService: AgenciesService,
  ) {}

  @Get('outstanding')
  @Roles(Role.ADMIN)
  getOutstanding(@CurrentUser() user: AuthenticatedUser) {
    return this.ledgerService.getOutstandingTotal(user.agencyId as string);
  }

  @Get('transactions')
  @Roles(Role.ADMIN)
  listTransactions(
    @CurrentUser() user: AuthenticatedUser,
    @Query('customerId') customerId?: string,
    @Query('type') type?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ledgerService.listTransactions(user.agencyId as string, {
      customerId,
      type,
      from,
      to,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('transactions/export')
  @Roles(Role.ADMIN)
  async exportTransactions(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('type') type?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    await this.assertAnalyticsExportEnabled(user.agencyId as string);
    const { data } = await this.ledgerService.listTransactions(user.agencyId as string, {
      type,
      from,
      to,
      limit: 5000,
    });
    const rows = data.map((t: any) => ({
      Date: t.createdAt,
      Customer: t.customer?.name ?? '',
      Phone: t.customer?.phone ?? '',
      Type: t.type,
      Method: t.method ?? '',
      Amount: t.amount,
      'Balance After': t.balanceAfter,
      'Recorded By': t.createdBy?.name ?? '',
      Note: t.note ?? '',
    }));
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    res.send(csv);
  }

  @Get('customers/:id')
  getStatement(@CurrentUser() user: AuthenticatedUser, @Param('id') customerId: string) {
    this.assertMayReadStatement(user, customerId);
    return this.ledgerService.getCustomerStatement(user.agencyId as string, customerId);
  }

  /** The statement that is printed or shared: complete for its period, with the balance before it. */
  @Get('customers/:id/statement')
  getPeriodStatement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Query() { from, to }: StatementPeriodDto,
  ) {
    this.assertMayReadStatement(user, customerId);
    return this.ledgerService.getPeriodStatement(
      user.agencyId as string,
      customerId,
      new Date(from),
      new Date(to),
    );
  }

  @Post('customers/:id/udhar')
  @Roles(Role.ADMIN)
  async giveUdhar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Body() dto: LedgerAmountDto,
  ) {
    await this.agenciesService.assertUdharAllowed(user.agencyId as string);
    const { entry } = await this.ledgerService.giveUdhar({
      agencyId: user.agencyId as string,
      customerId,
      amount: dto.amount,
      note: dto.note,
      createdBy: user.userId as string,
    });
    return entry;
  }

  @Post('customers/:id/repayment')
  @Roles(Role.ADMIN)
  async recordRepayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Body() dto: RepaymentDto,
  ) {
    const { entry } = await this.ledgerService.recordRepayment({
      agencyId: user.agencyId as string,
      customerId,
      amount: dto.amount,
      note: dto.note,
      method: dto.method,
      createdBy: user.userId as string,
    });
    return entry;
  }

  @Post('customers/:id/collect')
  @Roles(Role.DELIVERY_AGENT)
  collect(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Body() dto: CollectUdharDto,
  ) {
    return this.ledgerService.collectByAgent({
      agencyId: user.agencyId as string,
      agentId: user.userId as string,
      customerId,
      ...dto,
    });
  }

  /** Staff may view any customer's statement; a customer only their own. */
  private assertMayReadStatement(user: AuthenticatedUser, customerId: string) {
    if (user.role === Role.CONSUMER && customerId !== user.userId) {
      throw new ForbiddenAppException('NOT_YOUR_ACCOUNT', 'You can only view your own udhar statement.');
    }
  }

  // Real (not just UI-hidden) gate — see UsersController's identical helper.
  private async assertAnalyticsExportEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'analyticsExport');
    if (!enabled) {
      throw new ConflictAppException(
        'ANALYTICS_EXPORT_NOT_ON_PLAN',
        'CSV export is not enabled for your agency. Ask your admin to upgrade the plan.',
      );
    }
  }
}
