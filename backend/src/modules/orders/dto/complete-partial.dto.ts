import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { CompleteOrderDto } from './settle-order.dto';

// Stable codes, not free text: the frontend translates them.
export enum ClosedShortReason {
  CUSTOMER_DOES_NOT_NEED = 'customer_does_not_need',
  NOT_ENOUGH_STOCK = 'not_enough_stock',
  CUSTOMER_WILL_REORDER = 'customer_will_reorder',
  WRONG_QUANTITY = 'wrong_quantity',
}

// See OrdersService.completeByAgent.
export class CompleteByAgentDto extends CompleteOrderDto {
  @ApiProperty({
    enum: ClosedShortReason,
    required: false,
    description: 'Needed for a part-delivered order.',
  })
  @IsOptional()
  @IsEnum(ClosedShortReason)
  reason?: ClosedShortReason;
}

// See OrdersService.completePartial.
export class CompletePartialDto extends CompleteOrderDto {
  @ApiProperty({ enum: ClosedShortReason })
  @IsEnum(ClosedShortReason)
  reason: ClosedShortReason;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;

  @ApiProperty({
    required: false,
    description:
      'true = the undelivered cylinders are back in the warehouse; otherwise they stay on the agent truck.',
  })
  @IsOptional()
  @IsBoolean()
  returnToWarehouse?: boolean;
}
