import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

/** Exact moments, not days: the caller knows where its own day starts, the server runs in UTC. */
export class StatementPeriodDto {
  @ApiProperty({ example: '2026-11-30T18:30:00.000Z' })
  @IsDateString()
  from: string;

  @ApiProperty({ example: '2026-12-31T18:29:59.999Z' })
  @IsDateString()
  to: string;
}
