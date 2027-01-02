import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class FactoryMovementDto {
  @ApiProperty({ example: { '14.2': 20 } })
  @IsObject()
  quantities: Record<string, number>;
}

export class TransferStockDto {
  @ApiProperty()
  @IsString()
  toWarehouseId: string;

  @ApiProperty({ example: { filled: { '14.2': 5 }, empty: { '14.2': 2 } } })
  @IsOptional()
  @IsObject()
  filled?: Record<string, number>;

  @IsOptional()
  @IsObject()
  empty?: Record<string, number>;
}

export class ManualAdjustmentDto {
  @ApiProperty({ required: false, example: { '14.2': -1 } })
  @IsOptional()
  @IsObject()
  filled?: Record<string, number>;

  @ApiProperty({ required: false, example: { '14.2': -1 } })
  @IsOptional()
  @IsObject()
  empty?: Record<string, number>;

  @ApiProperty({ required: false, example: { '14.2': 30 }, description: 'Cylinders at the factory.' })
  @IsOptional()
  @IsObject()
  factory?: Record<string, number>;

  @ApiProperty({ example: 'Recount after breakage' })
  @IsString()
  @MaxLength(500)
  note: string;
}
