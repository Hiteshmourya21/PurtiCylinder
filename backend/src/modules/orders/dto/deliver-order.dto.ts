import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../../../common/enums/order-status.enum';

export class PaymentInputDto {
  @ApiProperty()
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({
    enum: PaymentMethod,
    required: false,
    description: 'Defaults to credit/udhar when omitted.',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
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

  @ApiProperty({ required: false, type: PaymentInputDto })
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
