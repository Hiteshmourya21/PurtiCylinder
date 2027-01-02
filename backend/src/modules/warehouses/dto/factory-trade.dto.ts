import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNumber, IsObject, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const MAX_AMOUNT = 100_000_000;

export class FactoryCostDto {
  @ApiProperty({ required: false, description: 'What the gas cost.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  gasCost?: number;

  @ApiProperty({ required: false, description: 'Transport, loading and other charges.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  otherCost?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class BuyCylindersDto extends FactoryCostDto {
  @ApiProperty({ example: { '14.2': 20 } })
  @IsObject()
  quantities: Record<string, number>;

  @ApiProperty({ enum: ['filled', 'empty'], description: 'How they arrive.' })
  @IsIn(['filled', 'empty'])
  arriveAs: 'filled' | 'empty';

  @ApiProperty({ required: false, description: 'The one-time price of the cylinders themselves.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  cylinderCost?: number;
}

export class GiveBackCylindersDto {
  @ApiProperty({ example: { '14.2': 5 } })
  @IsObject()
  quantities: Record<string, number>;

  @ApiProperty({ required: false, description: 'Money the factory paid back.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  refund?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class ReceiveFilledDto extends FactoryCostDto {
  @ApiProperty({ example: { '14.2': 20 } })
  @IsObject()
  quantities: Record<string, number>;
}
