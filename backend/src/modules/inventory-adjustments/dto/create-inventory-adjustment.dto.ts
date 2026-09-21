import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateInventoryAdjustmentDto {
  @ApiProperty({ description: 'The delivery agent or customer whose inventory is being corrected.' })
  @IsString()
  targetUserId: string;

  @ApiProperty({
    required: false,
    example: { '14.2': 2 },
    description: 'Per-cylinder-type delta for filled stock — positive adds, negative removes.',
  })
  @IsOptional()
  @IsObject()
  filledDelta?: Record<string, number>;

  @ApiProperty({ required: false, example: { '14.2': -1 } })
  @IsOptional()
  @IsObject()
  emptyDelta?: Record<string, number>;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  reason: string;

  @ApiProperty({ default: false })
  @IsBoolean()
  adjustWarehouse: boolean;

  @ApiProperty({ required: false, description: 'Required when adjustWarehouse is true.' })
  @IsOptional()
  @IsString()
  warehouseId?: string;
}
