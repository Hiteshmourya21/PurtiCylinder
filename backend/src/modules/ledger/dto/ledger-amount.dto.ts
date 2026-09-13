import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

export class LedgerAmountDto {
  @ApiProperty({ example: 500 })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ required: false, example: 'Gave 1x 14.2kg cylinder without payment' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
