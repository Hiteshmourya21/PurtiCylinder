import { Body, Controller, Get, Param, Patch, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { toCsv } from '../../common/utils/csv.util';
import { IntelligenceReportService, ReportRange } from './intelligence-report.service';
import { IntelligenceActionsService } from './intelligence-actions.service';
import { UpdateInsightStatusDto } from './dto/update-insight-status.dto';
import {
  businessReportToCsvRows,
  customerReportToCsvRows,
  agentReportToCsvRows,
} from './lib/report-csv.util';
import { InsightCategory, InsightStatus } from './schemas/insight-action.schema';

function parseRange(from?: string, to?: string, compare?: string): ReportRange {
  return { from, to, compare: compare !== 'false' };
}

@ApiTags('intelligence')
@ApiBearerAuth()
@Controller('intelligence')
@Roles(Role.ADMIN)
export class IntelligenceController {
  constructor(
    private readonly reports: IntelligenceReportService,
    private readonly actions: IntelligenceActionsService,
  ) {}

  // Same data as the "Business" report — powers both the always-on
  // Intelligence Pro dashboard and the report generator's business option
  // (see IntelligenceReportService's own note on why these aren't separate
  // computations).
  @Get('dashboard')
  dashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    return this.reports.generateBusinessReport(user.agencyId as string, parseRange(from, to, compare));
  }

  @Get('reports/business')
  businessReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    return this.reports.generateBusinessReport(user.agencyId as string, parseRange(from, to, compare));
  }

  @Get('reports/customer')
  customerReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query('customerId') customerId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    if (!customerId) throw new ConflictAppException('CUSTOMER_ID_REQUIRED', 'customerId is required.');
    return this.reports.generateCustomerReport(
      user.agencyId as string,
      customerId,
      parseRange(from, to, compare),
    );
  }

  @Get('reports/agent')
  agentReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    if (!agentId) throw new ConflictAppException('AGENT_ID_REQUIRED', 'agentId is required.');
    return this.reports.generateAgentReport(user.agencyId as string, agentId, parseRange(from, to, compare));
  }

  @Get('reports/business/export')
  async exportBusinessReport(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    const report = await this.reports.generateBusinessReport(
      user.agencyId as string,
      parseRange(from, to, compare),
    );
    const csv = toCsv(businessReportToCsvRows(report));
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="business-report.csv"');
    res.send(csv);
  }

  @Get('reports/customer/export')
  async exportCustomerReport(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('customerId') customerId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    if (!customerId) throw new ConflictAppException('CUSTOMER_ID_REQUIRED', 'customerId is required.');
    const report = await this.reports.generateCustomerReport(
      user.agencyId as string,
      customerId,
      parseRange(from, to, compare),
    );
    const csv = toCsv(customerReportToCsvRows(report));
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="customer-report-${customerId}.csv"`);
    res.send(csv);
  }

  @Get('reports/agent/export')
  async exportAgentReport(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('compare') compare?: string,
  ) {
    if (!agentId) throw new ConflictAppException('AGENT_ID_REQUIRED', 'agentId is required.');
    const report = await this.reports.generateAgentReport(
      user.agencyId as string,
      agentId,
      parseRange(from, to, compare),
    );
    const csv = toCsv(agentReportToCsvRows(report));
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="agent-report-${agentId}.csv"`);
    res.send(csv);
  }

  @Get('actions')
  listActions(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: InsightStatus,
    @Query('category') category?: InsightCategory,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.actions.listForAgency(user.agencyId as string, {
      status,
      category,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Patch('actions/:id')
  updateAction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateInsightStatusDto,
  ) {
    return this.actions.updateStatus(user.agencyId as string, id, dto.status, user.userId as string);
  }
}
