import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '../../../common/enums/role.enum';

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

  @ApiProperty({ enum: [Role.DELIVERY_AGENT, Role.CONSUMER] })
  @IsEnum([Role.DELIVERY_AGENT, Role.CONSUMER])
  role: Role.DELIVERY_AGENT | Role.CONSUMER;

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
}
