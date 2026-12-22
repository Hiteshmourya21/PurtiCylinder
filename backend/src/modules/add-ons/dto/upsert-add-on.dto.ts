import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

export class UpsertAddOnDto {
  @ApiProperty({ example: 'Live Tracking' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'live-tracking' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/, { message: 'slug must be lowercase, alphanumeric, and hyphen-separated' })
  slug: string;

  @ApiProperty({ required: false, example: 'Real-time delivery agent location on the tracking map.' })
  @IsOptional()
  @IsString()
  description?: string;

  // Bundle multiple feature keys under one purchase — e.g. a "Delivery Pro"
  // add-on can unlock ["deliveryPro", "liveTracking"] together so a customer
  // never has to separately buy the live-map add-on too.
  @ApiProperty({ example: ['deliveryPro', 'liveTracking'], type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  features: string[];

  @ApiProperty({ example: 499 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ enum: ['monthly', 'quarterly', 'annual'], example: 'monthly' })
  @IsEnum(['monthly', 'quarterly', 'annual'])
  billingPeriod: 'monthly' | 'quarterly' | 'annual';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, description: 'Shown on the public website' })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}
