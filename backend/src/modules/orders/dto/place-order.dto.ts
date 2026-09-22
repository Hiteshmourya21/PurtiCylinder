import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';

export class RequestedSlotDto {
  @ApiProperty({ description: 'ISO datetime — earliest the customer would accept delivery' })
  @IsDateString()
  windowStart: string;

  @ApiProperty({ description: 'ISO datetime — latest the customer would accept delivery' })
  @IsDateString()
  windowEnd: string;
}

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

  @ApiProperty({
    required: false,
    type: RequestedSlotDto,
    description: 'Delivery Pro only — a preferred delivery window, confirmed or adjusted by admin/manager.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RequestedSlotDto)
  requestedSlot?: RequestedSlotDto;
}
