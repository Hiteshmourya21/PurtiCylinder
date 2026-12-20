import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';

export class MaintenanceDateDto {
  @ApiProperty({ example: '2027-12-20T00:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  dueAt: Date;
}
