import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNumber, IsObject, IsOptional, IsString, Min } from 'class-validator';
import { GST_STATE_CODES, IsGstin } from '../../../common/utils/gst.util';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { ManagerPermissionSetting } from '../schemas/user.schema';

export class UpdateUserDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiProperty({ required: false, example: { '14.2': 950 } })
  @IsOptional()
  @IsObject()
  cylinderPrices?: Record<string, number>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  udharLimit?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, example: { lat: 28.6139, lng: 77.209 } })
  @IsOptional()
  @IsObject()
  location?: { lat: number; lng: number };

  // Consumer-only — see User.locationLocked.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  locationLocked?: boolean;

  // Consumer-only, for tax invoices. Null removes it.
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsGstin()
  gstin?: string | null;

  // Consumer-only — see User.gstStateCode.
  @ApiProperty({ required: false, nullable: true, example: '27' })
  @IsOptional()
  @IsIn(GST_STATE_CODES)
  gstStateCode?: string | null;

  // Manager role only — reassigning a manager to a different warehouse.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  warehouseId?: string;

  // Manager role only — see User.managerPermissions.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  managerPermissions?: Partial<Record<ManagerPermissionKey, ManagerPermissionSetting>>;
}
