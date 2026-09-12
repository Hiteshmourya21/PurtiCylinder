import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

export class UpdateThemeDto {
  @ApiProperty({ required: false, example: { primary: '#16a34a', primaryForeground: '#ffffff' } })
  @IsOptional()
  @IsObject()
  light?: Record<string, string>;

  @ApiProperty({ required: false, example: { primary: '#22c55e' } })
  @IsOptional()
  @IsObject()
  dark?: Record<string, string>;
}
