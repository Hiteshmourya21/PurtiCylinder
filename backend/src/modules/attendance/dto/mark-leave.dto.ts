import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString } from 'class-validator';

export class MarkLeaveDto {
  @ApiProperty()
  @IsString()
  userId: string;

  @ApiProperty({ example: '2026-09-16' })
  @IsDateString()
  date: string;
}
