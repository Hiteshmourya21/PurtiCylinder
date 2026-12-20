import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { IsGeneratedId } from '../../../common/identifiers/is-generated-id.decorator';

export class SettleHandoverDto {
  @ApiProperty()
  @IsGeneratedId()
  agentId: string;

  // The amount on the admin's screen. Refused if a payment came in since, so
  // nothing is marked as counted that the admin never saw.
  @ApiProperty()
  @IsNumber()
  @Min(0)
  expectedCash: number;

  @ApiProperty({ example: { '500': 10, '100': 3 } })
  @IsObject()
  notes: Record<string, number>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;

  @ApiProperty({ required: false, example: { '19': 3 } })
  @IsOptional()
  @IsObject()
  empties?: Record<string, number>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsGeneratedId()
  warehouseId?: string;
}
