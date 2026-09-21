import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateInsightStatusDto {
  @ApiProperty({ enum: ['dismissed', 'actioned'] })
  @IsIn(['dismissed', 'actioned'])
  status: 'dismissed' | 'actioned';
}
