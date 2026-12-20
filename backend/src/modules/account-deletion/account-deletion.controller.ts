import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AccountDeletionService } from './account-deletion.service';
import { DeleteOwnAccountDto, DeleteUserDto } from './dto/account-deletion.dto';

const TENANT_ROLES = [Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT, Role.CONSUMER];

// On every plan: deleting one's account can't be a paid feature.
@ApiTags('account-deletion')
@ApiBearerAuth()
@Controller()
export class AccountDeletionController {
  constructor(private readonly accountDeletion: AccountDeletionService) {}

  @Get('account-deletion/mine')
  @Roles(...TENANT_ROLES)
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.accountDeletion.getOwnState(user);
  }

  // Throttled because it checks a password.
  @Post('account-deletion/mine')
  @HttpCode(200)
  @Roles(...TENANT_ROLES)
  @Throttle({ default: { ttl: 900_000, limit: 10 } })
  requestMine(@CurrentUser() user: AuthenticatedUser, @Body() dto: DeleteOwnAccountDto) {
    return this.accountDeletion.requestOwn(user, dto.password);
  }

  @Delete('account-deletion/mine')
  @Roles(...TENANT_ROLES)
  cancelMine(@CurrentUser() user: AuthenticatedUser) {
    return this.accountDeletion.cancelOwn(user);
  }

  @Get('account-deletion/users/:id')
  @Roles(Role.ADMIN)
  stateFor(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.accountDeletion.getStateFor(user.agencyId as string, id);
  }

  @Post('account-deletion/users/:id')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  requestFor(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DeleteUserDto) {
    return this.accountDeletion.requestFor(
      user.agencyId as string,
      user.userId as string,
      id,
      dto.force === true,
    );
  }

  @Get('platform/account-deletions')
  @Roles(Role.PLATFORM_ADMIN)
  list() {
    return this.accountDeletion.listForPlatform();
  }

  @Post('platform/account-deletions/:id/complete')
  @HttpCode(200)
  @Roles(Role.PLATFORM_ADMIN)
  complete(@Param('id') id: string) {
    return this.accountDeletion.completeByPlatform(id);
  }
}
