import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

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
}
