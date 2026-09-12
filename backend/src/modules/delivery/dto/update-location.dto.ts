import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude } from 'class-validator';

export class UpdateLocationDto {
  @ApiProperty({ example: 28.6139 })
  @IsLatitude()
  lat: number;

  @ApiProperty({ example: 77.209 })
  @IsLongitude()
  lng: number;
}
