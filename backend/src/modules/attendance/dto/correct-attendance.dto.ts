import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';

class SessionInputDto {
  @ApiProperty()
  @IsDateString()
  clockInAt: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  clockOutAt?: string;
}

// Admin correction — replaces the day's sessions/status wholesale (see
// AttendanceService.correctRecord) rather than surgical per-field editing;
// simpler, and the diff still lands in `corrections` either way. `reason`
// is mandatory — every correction is auditable, never a silent overwrite.
export class CorrectAttendanceDto {
  @ApiProperty({ required: false, type: [SessionInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SessionInputDto)
  sessions?: SessionInputDto[];

  @ApiProperty({ required: false, enum: ['present', 'late', 'absent', 'leave'] })
  @IsOptional()
  @IsIn(['present', 'late', 'absent', 'leave'])
  status?: 'present' | 'late' | 'absent' | 'leave';

  @ApiProperty()
  @IsString()
  reason: string;
}
