import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class PickupOrderDto {
  // Older app versions send the id in the body too. Accepted and ignored.
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiProperty({
    required: false,
    example: { '14.2': 3 },
    description: 'Cylinders loaded on top of the order. Subject to the agency setting extraLoadMode.',
  })
  @IsOptional()
  @IsObject()
  extraQuantity?: Record<string, number>;

  @ApiProperty({
    required: false,
    example: { '14.2': 2 },
    description:
      'How many of the order come from the godown. The rest is spare stock already on the truck, or is loaded later. Omit to load the whole order.',
  })
  @IsOptional()
  @IsObject()
  fromGodown?: Record<string, number>;
}

export class LoadTruckDto {
  @ApiProperty({
    type: [String],
    description: 'Assigned orders to load. Empty: only top up the loaded ones.',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  orderIds: string[];

  @ApiProperty({ description: 'The godown all these orders come from.' })
  @IsString()
  warehouseId: string;

  @ApiProperty({ example: { '14.2': 17 }, description: 'What leaves the godown. May be less than needed.' })
  @IsObject()
  quantity: Record<string, number>;
}

export class LoadMoreDto {
  @ApiProperty({ example: { '14.2': 2 } })
  @IsObject()
  quantity: Record<string, number>;
}
