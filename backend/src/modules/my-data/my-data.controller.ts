import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { LimitDataCopy } from '../../common/throttling/limits';
import { MyDataService } from './my-data.service';

// On every plan: seeing one's own data is a legal right, not a paid feature.
@ApiTags('my-data')
@ApiBearerAuth()
@Controller('my-data')
export class MyDataController {
  constructor(private readonly myData: MyDataService) {}

  /** Built on request and never stored. Only ever the caller's own data: there is no id to pass. */
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT, Role.CONSUMER)
  @LimitDataCopy()
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.myData.collect(user);
  }
}
