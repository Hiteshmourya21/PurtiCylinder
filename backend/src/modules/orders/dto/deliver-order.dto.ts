import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../../../common/enums/order-status.enum';

// An advance is not a choice: whatever goes on udhar is taken from it first.
export const DELIVERY_METHODS = [
  PaymentMethod.CASH,
  PaymentMethod.UPI,
  PaymentMethod.CARD,
  PaymentMethod.CREDIT,
];

export class PaymentInputDto {
  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @ApiProperty({
    enum: DELIVERY_METHODS,
    required: false,
    description: 'Defaults to credit/udhar when omitted.',
  })
  @IsOptional()
  @IsIn(DELIVERY_METHODS)
  method?: PaymentMethod;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  receiptNumber?: string;
}

export class DeliverOrderDto {
  @ApiProperty({ example: { '14.2': 1 } })
  @IsObject()
  deliveredQuantity: Record<string, number>;

  @ApiProperty({ required: false, example: { '14.2': 1 } })
  @IsOptional()
  @IsObject()
  collectedEmpties?: Record<string, number>;

  @ApiProperty({
    required: false,
    type: [PaymentInputDto],
    description: 'Everything paid on this visit, e.g. part UPI, part cash, part udhar.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PaymentInputDto)
  payments?: PaymentInputDto[];

  // One payment, as sent by pages opened before `payments` existed.
  @ApiProperty({ required: false, type: PaymentInputDto, deprecated: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentInputDto)
  payment?: PaymentInputDto;

  @ApiProperty({
    required: false,
    description:
      'OTP read aloud by the customer. Required whenever the order has one set (every order created after this feature shipped).',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  otp?: string;

  @ApiProperty({
    required: false,
    description: 'Partial delivery only: the customer does not want the remaining cylinders.',
  })
  @IsOptional()
  @IsBoolean()
  restNotNeeded?: boolean;
}
