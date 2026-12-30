import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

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

export class LoadMoreDto {
  @ApiProperty({ example: { '14.2': 2 } })
  @IsObject()
  quantity: Record<string, number>;
}
