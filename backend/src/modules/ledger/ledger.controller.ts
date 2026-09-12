import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { LedgerService } from './ledger.service';
import { LedgerAmountDto } from './dto/ledger-amount.dto';

@ApiTags('ledger')
@ApiBearerAuth()
@Controller('ledger')
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get('outstanding')
  @Roles(Role.ADMIN)
  getOutstanding(@CurrentUser() user: AuthenticatedUser) {
    return this.ledgerService.getOutstandingTotal(user.agencyId as string);
  }

  @Get('customers/:id')
  @Roles(Role.ADMIN, Role.DELIVERY_AGENT)
  getStatement(@CurrentUser() user: AuthenticatedUser, @Param('id') customerId: string) {
    return this.ledgerService.getCustomerStatement(user.agencyId as string, customerId);
  }

  @Post('customers/:id/udhar')
  @Roles(Role.ADMIN)
  giveUdhar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Body() dto: LedgerAmountDto,
  ) {
    return this.ledgerService.giveUdhar({
      agencyId: user.agencyId as string,
      customerId,
      amount: dto.amount,
      note: dto.note,
      createdBy: user.userId as string,
    });
  }

  @Post('customers/:id/repayment')
  @Roles(Role.ADMIN)
  recordRepayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') customerId: string,
    @Body() dto: LedgerAmountDto,
  ) {
    return this.ledgerService.recordRepayment({
      agencyId: user.agencyId as string,
      customerId,
      amount: dto.amount,
      note: dto.note,
      createdBy: user.userId as string,
    });
  }
}
