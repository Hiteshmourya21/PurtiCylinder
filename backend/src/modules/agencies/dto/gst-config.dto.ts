import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsNumber,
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

export function IsGstConfig() {
  return applyDecorators(
    ValidateNested(),
    Type(() => GstConfigDto),
  );
}
