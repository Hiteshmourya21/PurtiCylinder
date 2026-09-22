import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

// Both fields optional — omit both to confirm the customer's requested
// window as-is; pass either/both to adjust it. See OrdersService.confirmSlot.
export class ConfirmSlotDto {
  @ApiProperty({ required: false, description: 'ISO datetime — omit to keep the requested windowStart' })
  @IsOptional()
  @IsDateString()
  windowStart?: string;

  @ApiProperty({ required: false, description: 'ISO datetime — omit to keep the requested windowEnd' })
  @IsOptional()
  @IsDateString()
  windowEnd?: string;
}
