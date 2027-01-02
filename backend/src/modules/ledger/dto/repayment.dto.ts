import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { REPAYMENT_METHODS, RepaymentMethod } from '../../../common/enums/order-status.enum';
import { LedgerAmountDto } from './ledger-amount.dto';

export class RepaymentDto extends LedgerAmountDto {
  // Optional, because an app that was open before this existed does not send it.
  @ApiProperty({ required: false, enum: REPAYMENT_METHODS })
  @IsOptional()
  @IsIn(REPAYMENT_METHODS)
  method?: RepaymentMethod;
}

export class CollectUdharDto extends LedgerAmountDto {
  @ApiProperty({ enum: REPAYMENT_METHODS })
  @IsIn(REPAYMENT_METHODS)
  method: RepaymentMethod;
}
