import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsGstin } from '../../../common/utils/gst.util';

export class GstRateDto {
  @ApiProperty({ example: '19' })
  @IsString()
  @IsNotEmpty()
  cylinderType: string;

  @ApiProperty({ example: '271119' })
  @Matches(/^(\d{4}|\d{6}|\d{8})$/, { message: 'hsn must be 4, 6 or 8 digits' })
  hsn: string;

  @ApiProperty({ example: 18 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  ratePercent: number;
}

export class GstConfigDto {
  @ApiProperty({ example: '27AAPFU0939F1ZV' })
  @IsGstin()
  gstin: string;

  @ApiProperty({ example: 'Purti Gas Agency' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  legalName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  address: string;

  // Three characters at most: GST allows 16 in the whole invoice number.
  @ApiProperty({ example: 'INV' })
  @Matches(/^[A-Z0-9]{1,3}$/, { message: 'invoicePrefix must be 1 to 3 capital letters or digits' })
  invoicePrefix: string;

  @ApiProperty({ type: [GstRateDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique((rate: GstRateDto) => rate.cylinderType)
  @ValidateNested({ each: true })
  @Type(() => GstRateDto)
  rates: GstRateDto[];
}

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
  @ValidateNested()
  @Type(() => GstConfigDto)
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
