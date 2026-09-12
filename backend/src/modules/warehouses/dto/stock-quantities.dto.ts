import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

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
