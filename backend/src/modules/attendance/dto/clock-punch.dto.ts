import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsOptional } from 'class-validator';

// Location is opt-in/best-effort — never required. Mirrors
// UpdateLocationDto's shape (delivery module) but stays optional here since
// a clock-in/out must never fail just because geolocation wasn't available.
export class ClockPunchDto {
  @ApiProperty({ required: false, example: 28.6139 })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiProperty({ required: false, example: 77.209 })
  @IsOptional()
  @IsLongitude()
  lng?: number;
}
