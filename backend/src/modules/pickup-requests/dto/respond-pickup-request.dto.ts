import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class RespondPickupRequestDto {
  @ApiProperty()
  @IsBoolean()
  approve: boolean;
}
