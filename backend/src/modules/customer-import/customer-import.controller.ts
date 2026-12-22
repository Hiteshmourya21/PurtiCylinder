import { Controller, HttpCode, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CustomerImportService } from './customer-import.service';

// Kept in memory only. The file is never written anywhere.
const CsvFile = () =>
  UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1024 * 1024, files: 1 } }));

type Upload = { buffer: Buffer } | undefined;

@ApiTags('customer-import')
@ApiBearerAuth()
@Controller('customers/import')
export class CustomerImportController {
  constructor(private readonly customerImport: CustomerImportService) {}

  @Post('preview')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @CsvFile()
  preview(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Upload) {
    return this.customerImport.preview(user.agencyId as string, file?.buffer);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @CsvFile()
  import(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Upload) {
    return this.customerImport.import(user.agencyId as string, user.userId as string, file?.buffer);
  }
}
