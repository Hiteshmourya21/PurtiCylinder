import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class RespondPickupRequestDto {
  @ApiProperty()
  @IsBoolean()
  approve: boolean;

  // Only meaningful when approve: true — how many of each requested
  // cylinder type the customer is actually confirming as picked up, capped
  // server-side to what they actually have (see
  // OrdersService.collectEmptiesFromCustomer). Omitted entirely, the
  // customer's full current holding of each type is collected, same as
  // before this field existed.
  @ApiProperty({ required: false, example: { '14.2': 2 } })
  @IsOptional()
  @IsObject()
  collectedQuantities?: Record<string, number>;
}
