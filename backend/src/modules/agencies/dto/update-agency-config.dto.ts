import { GstConfigDto, IsGstConfig } from './gst-config.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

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

  @ApiProperty({ required: false, enum: ['off', 'approval', 'allowed'] })
  @IsOptional()
  @IsIn(['off', 'approval', 'allowed'])
  agentCompleteMode?: 'off' | 'approval' | 'allowed';

  @ApiProperty({ required: false, enum: ['off', 'approval', 'allowed'] })
  @IsOptional()
  @IsIn(['off', 'approval', 'allowed'])
  pickupWithoutPhoneMode?: 'off' | 'approval' | 'allowed';

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @IsBoolean()
  agentsCanTakeOrders?: boolean;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @IsBoolean()
  agentsCanSellExtra?: boolean;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @IsBoolean()
  agentsCanLoadSpare?: boolean;

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  agentsCanCollectUdhar?: boolean;

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  customersCanCancel?: boolean;

  @ApiProperty({ required: false, example: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  problemReportDays?: number;

  // Null removes it.
  @ApiProperty({ required: false, nullable: true, example: '98765 43210' })
  @IsOptional()
  @Matches(/^\+?[0-9 ]{10,16}$/)
  customerPhone?: string | null;

  // The same rule as the frontend's utils/upi.ts. Null removes it.
  @ApiProperty({ required: false, nullable: true, example: 'agency@okhdfcbank' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/, { message: 'upiId must look like name@bank' })
  upiId?: string | null;

  @ApiProperty({ required: false, nullable: true, example: 'Purti Gas Agency' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  upiPayeeName?: string | null;

  // Null turns the email off.
  @ApiProperty({ required: false, nullable: true, enum: ['en', 'hi'] })
  @IsOptional()
  @IsIn(['en', 'hi'])
  dailySummaryEmail?: 'en' | 'hi' | null;

  @ApiProperty({ required: false, example: { enabled: true, normal: 240, high: 120, urgent: 60 } })
  @IsOptional()
  @IsObject()
  defaultSlaMinutes?: { enabled: boolean } & Record<'normal' | 'high' | 'urgent', number>;
}
