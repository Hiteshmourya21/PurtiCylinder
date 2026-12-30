import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../../../common/enums/order-status.enum';

// Udhar is not a choice here: whatever this does not cover goes there by itself.
export const SETTLEMENT_METHODS = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.CARD] as const;

/** Money the office took for an order just before closing it. */
export class OrderSettlementDto {
  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @ApiProperty({ enum: SETTLEMENT_METHODS })
  @IsIn(SETTLEMENT_METHODS)
  method: (typeof SETTLEMENT_METHODS)[number];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  receiptNumber?: string;
}

// See OrdersService.verifyAdmin.
export class CompleteOrderDto {
  @ApiProperty({ required: false, type: [OrderSettlementDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => OrderSettlementDto)
  settlements?: OrderSettlementDto[];

  // One payment, as sent by pages opened before `settlements` existed.
  @ApiProperty({ required: false, type: OrderSettlementDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => OrderSettlementDto)
  settlement?: OrderSettlementDto;
}
