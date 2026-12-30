import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

// Stable codes, not free text: the frontend translates them.
export enum CustomerCancelReason {
  MISTAKE = 'mistake',
  NOT_NEEDED = 'not_needed',
  TOO_LATE = 'too_late',
  BOUGHT_ELSEWHERE = 'bought_elsewhere',
  OTHER = 'other',
}

// See OrdersService.cancelByCustomer.
export class CustomerCancelDto {
  @ApiProperty({ enum: CustomerCancelReason })
  @IsEnum(CustomerCancelReason)
  reason: CustomerCancelReason;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
