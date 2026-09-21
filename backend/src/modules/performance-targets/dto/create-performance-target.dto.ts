import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsIn, IsNumber, IsString, Min } from 'class-validator';

// The key itself stays a free string (not a real enum on the schema) so a
// future metric doesn't need a schema change, just a new IsIn value here and
// a new case in PerformanceTargetsService.computeActualValue.
const SUPPORTED_METRIC_KEYS = [
  'deliveriesCompleted',
  'collectionAmount',
  'cylindersDelivered',
  'attendanceRate',
] as const;

export class CreatePerformanceTargetDto {
  @ApiProperty()
  @IsString()
  userId: string;

  @ApiProperty({ enum: SUPPORTED_METRIC_KEYS, example: 'deliveriesCompleted' })
  @IsIn(SUPPORTED_METRIC_KEYS)
  metricKey: string;

  @ApiProperty({ enum: ['daily', 'weekly', 'monthly'], example: 'weekly' })
  @IsEnum(['daily', 'weekly', 'monthly'])
  period: 'daily' | 'weekly' | 'monthly';

  @ApiProperty({ example: 25 })
  @IsNumber()
  @Min(1)
  targetValue: number;
}
