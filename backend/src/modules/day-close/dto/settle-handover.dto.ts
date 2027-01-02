import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { IsGeneratedId } from '../../../common/identifiers/is-generated-id.decorator';

export class SettleHandoverDto {
  @ApiProperty()
  @IsGeneratedId()
  agentId: string;

  // The amount on the admin's screen. Refused if a payment came in since, so
  // nothing is marked as received that the admin never saw.
  @ApiProperty()
  @IsNumber()
  @Min(0)
  expectedCash: number;

  @ApiProperty({ example: 5300, description: 'The cash the agent really gave.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100_000_000)
  receivedCash: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
