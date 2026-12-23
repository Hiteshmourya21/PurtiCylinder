import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class ExpandLinkDto {
  @ApiProperty({ example: 'https://maps.app.goo.gl/abc123' })
  @IsString()
  @MaxLength(500)
  url: string;
}
