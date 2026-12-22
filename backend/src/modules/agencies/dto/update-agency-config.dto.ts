import { GstConfigDto, IsGstConfig } from './gst-config.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsNumber, IsObject, IsOptional, IsString, Min } from 'class-validator';

export class UpdateAgencyConfigDto {
  @ApiProperty({ required: false, example: ['14.2', '19', '5'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cylinderTypes?: string[];

  @ApiProperty({ required: false, enum: ['per-type', 'flat'] })
  @IsOptional()
  @IsIn(['per-type', 'flat'])
  pricingMode?: 'per-type' | 'flat';

  @ApiProperty({ required: false, example: { '14.2': 950 } })
  @IsOptional()
  @IsObject()
  defaultCylinderPrices?: Record<string, number>;

  @ApiProperty({ required: false, example: 2000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultUdharLimit?: number;

  // Null turns tax invoices off. Issued ones stay.
  @ApiProperty({ required: false, nullable: true, type: GstConfigDto })
  @IsOptional()
  @IsGstConfig()
  gst?: GstConfigDto | null;

  @ApiProperty({ required: false, example: 'INR' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ required: false, enum: ['en', 'hi'] })
  @IsOptional()
  @IsIn(['en', 'hi'])
  defaultLocale?: 'en' | 'hi';

  @ApiProperty({ required: false, example: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  lowStockThreshold?: number;

  @ApiProperty({ required: false, enum: ['off', 'approval', 'allowed'] })
  @IsOptional()
  @IsIn(['off', 'approval', 'allowed'])
  extraLoadMode?: 'off' | 'approval' | 'allowed';

  @ApiProperty({ required: false, example: { enabled: true, normal: 240, high: 120, urgent: 60 } })
  @IsOptional()
  @IsObject()
  defaultSlaMinutes?: { enabled: boolean } & Record<'normal' | 'high' | 'urgent', number>;
}
