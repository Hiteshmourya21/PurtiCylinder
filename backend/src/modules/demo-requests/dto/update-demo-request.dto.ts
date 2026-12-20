import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DEMO_REQUEST_STATUSES, DemoRequestStatus } from '../schemas/demo-request.schema';

export class UpdateDemoRequestDto {
  @ApiProperty({ enum: DEMO_REQUEST_STATUSES })
  @IsIn(DEMO_REQUEST_STATUSES)
  status: DemoRequestStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
