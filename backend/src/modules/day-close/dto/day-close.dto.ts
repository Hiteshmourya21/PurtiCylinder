import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { IsGeneratedId } from '../../../common/identifiers/is-generated-id.decorator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CloseDayDto {
  @ApiProperty({ example: '2026-12-20' })
  @Matches(DATE)
  date: string;
}

export class ListDaysDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ListHandoversDto {
  @IsOptional()
  @Matches(DATE)
  date?: string;

  @IsOptional()
  @IsGeneratedId()
  agentId?: string;
}
