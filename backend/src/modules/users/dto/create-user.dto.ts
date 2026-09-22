import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '../../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { ManagerPermissionSetting } from '../schemas/user.schema';

export class CreateUserDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ enum: [Role.DELIVERY_AGENT, Role.CONSUMER, Role.MANAGER] })
  @IsEnum([Role.DELIVERY_AGENT, Role.CONSUMER, Role.MANAGER])
  role: Role.DELIVERY_AGENT | Role.CONSUMER | Role.MANAGER;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  // Free-text area/zone (Delivery Pro's area-wise performance breakdown) —
  // consumer only, ignored for a delivery agent, same idiom as `address`.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  area?: string;

  // Consumer's delivery destination coordinates (Delivery Pro) — the admin
  // can set this at creation time via the map picker; ignored for a
  // delivery agent (they use currentLocation instead, written via PATCH
  // /delivery/location once they log in, not at creation).
  @ApiProperty({ required: false, example: { lat: 28.6139, lng: 77.209 } })
  @IsOptional()
  @IsObject()
  location?: { lat: number; lng: number };

  // Consumer-only, admin-set at creation time — see User.locationLocked.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  locationLocked?: boolean;

  // Manager role only — which Warehouse this manager is scoped to.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  warehouseId?: string;

  // Manager role only — loosely validated like cylinderPrices/location
  // elsewhere in this DTO; see User.managerPermissions for the shape.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  managerPermissions?: Partial<Record<ManagerPermissionKey, ManagerPermissionSetting>>;
}
