import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class UpsertPlanDto {
  @ApiProperty({ example: 'Starter' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'starter' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/, { message: 'slug must be lowercase, alphanumeric, and hyphen-separated' })
  slug: string;

  @ApiProperty({ example: { maxWarehouses: 1, maxDeliveryAgents: 3 } })
  @IsObject()
  limits: Record<string, number>;

  @ApiProperty({ example: { multiWarehouse: false, udharManagement: true } })
  @IsObject()
  features: Record<string, boolean>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, description: 'Shown on the public website' })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @ApiProperty({ enum: ['monthly', 'quarterly', 'annual', 'one-time'], example: 'monthly' })
  @IsEnum(['monthly', 'quarterly', 'annual', 'one-time'])
  billingPeriod: 'monthly' | 'quarterly' | 'annual' | 'one-time';

  @ApiProperty({ example: 999 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ required: false, example: 3000, description: 'Yearly, from the second year' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maintenancePrice?: number;
}
