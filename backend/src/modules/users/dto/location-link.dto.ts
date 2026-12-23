import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsString, MaxLength } from 'class-validator';

export class OpenLocationLinkDto {
  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  token: string;
}

export class SaveLocationLinkDto extends OpenLocationLinkDto {
  @ApiProperty({ example: 28.6139 })
  @IsLatitude()
  lat: number;

  @ApiProperty({ example: 77.209 })
  @IsLongitude()
  lng: number;
}
