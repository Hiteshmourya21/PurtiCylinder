import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class PlaceOrderDto {
  @ApiProperty({ example: { '14.2': 1 }, description: 'Quantity requested per cylinder type' })
  @IsObject()
  quantity: Record<string, number>;

  @ApiProperty({ required: false, description: "Defaults to the agency's default warehouse" })
  @IsOptional()
  @IsString()
  warehouseId?: string;

  @ApiProperty({ required: false, description: 'Admin-only: place the order on behalf of this customer' })
  @IsOptional()
  @IsString()
  consumerId?: string;
}
