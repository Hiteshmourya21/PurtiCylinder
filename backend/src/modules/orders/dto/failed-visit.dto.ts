import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

// Stable codes, not free text: the frontend translates them.
export enum FailedVisitReason {
  NOT_HOME = 'not_home',
  REFUSED = 'refused',
  WRONG_ADDRESS = 'wrong_address',
  NO_MONEY = 'no_money',
  OTHER = 'other',
}

// See OrdersService.reportFailedVisit.
export class ReportFailedVisitDto {
  @ApiProperty({ enum: FailedVisitReason })
  @IsEnum(FailedVisitReason)
  reason: FailedVisitReason;

  @ApiProperty({ required: false, description: 'The customer can see it too.' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
