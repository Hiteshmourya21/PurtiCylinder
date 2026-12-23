import { Body, Controller, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { DeliveryPhotosService } from './delivery-photos.service';
import { CleanUpPhotosDto } from './dto/clean-up-photos.dto';

// The app makes photos smaller before it sends them, to about 200 KB.
const MAX_BYTES = 1024 * 1024;

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders/:id/photos')
export class DeliveryPhotosController {
  constructor(private readonly deliveryPhotos: DeliveryPhotosService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT, Role.CONSUMER)
  list(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.deliveryPhotos.listForOrder(id, user);
  }

  @Post()
  @Roles(Role.DELIVERY_AGENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ) {
    return this.deliveryPhotos.add(id, user, file?.buffer);
  }
}

@ApiTags('platform')
@ApiBearerAuth()
@Controller('platform/photo-storage')
@Roles(Role.PLATFORM_ADMIN)
export class PhotoStorageController {
  constructor(private readonly deliveryPhotos: DeliveryPhotosService) {}

  @Get()
  get() {
    return this.deliveryPhotos.getStorage();
  }

  @Post('clean-up')
  @HttpCode(200)
  cleanUp(@CurrentUser() user: AuthenticatedUser, @Body() { months }: CleanUpPhotosDto) {
    return this.deliveryPhotos.cleanUp(months, user.userId as string);
  }
}
