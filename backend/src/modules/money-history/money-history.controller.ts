import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { MoneyHistoryDto } from './money-history.dto';
import { MoneyHistoryService } from './money-history.service';

// On every plan. Owner only, like day close: it also shows what managers did.
@ApiTags('money-history')
@ApiBearerAuth()
@Controller('money-history')
export class MoneyHistoryController {
  constructor(private readonly moneyHistory: MoneyHistoryService) {}

  @Get()
  @Roles(Role.ADMIN)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: MoneyHistoryDto) {
    const { from, to, personId, beforeAt, beforeId } = query;
    return this.moneyHistory.list(user.agencyId as string, {
      from: new Date(from),
      to: new Date(to),
      personId,
      before: beforeAt && beforeId ? { at: new Date(beforeAt), id: beforeId } : undefined,
    });
  }
}
