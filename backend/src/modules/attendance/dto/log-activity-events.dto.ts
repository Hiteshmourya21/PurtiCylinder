import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

const ACTIVITY_EVENT_TYPES = [
  'app_foreground',
  'app_background',
  'navigation_started',
  'navigation_returned',
] as const;

class ActivityEventDto {
  @ApiProperty({ enum: ACTIVITY_EVENT_TYPES })
  @IsIn(ACTIVITY_EVENT_TYPES)
  type: (typeof ACTIVITY_EVENT_TYPES)[number];

  @ApiProperty()
  @IsDateString()
  at: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  relatedOrderId?: string;
}

// Batched, not one request per event — the RN shell buffers AppState
// transitions and the web app's NavigateButton click locally, then flushes
// a small array. See attendance.controller.ts.
export class LogActivityEventsDto {
  @ApiProperty({ type: [ActivityEventDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ActivityEventDto)
  events: ActivityEventDto[];
}
