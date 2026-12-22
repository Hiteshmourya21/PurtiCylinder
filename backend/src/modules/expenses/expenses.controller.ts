import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateExpenseDto, ExpenseMonthDto } from './expense.dto';
import { ExpensesService } from './expenses.service';

// On every plan. Owner only: it shows salaries and what the agency earns.
@ApiTags('expenses')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  month(@CurrentUser() user: AuthenticatedUser, @Query() query: ExpenseMonthDto) {
    return this.expenses.getMonth(user.agencyId as string, query.month);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateExpenseDto) {
    return this.expenses.create(user.agencyId as string, user.userId as string, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.expenses.remove(user.agencyId as string, id);
  }
}
