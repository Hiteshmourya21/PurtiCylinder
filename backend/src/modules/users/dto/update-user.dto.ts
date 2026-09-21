import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsObject, IsOptional, IsString, Min } from 'class-validator';

export class UpdateUserDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiProperty({ required: false, example: { '14.2': 950 } })
  @IsOptional()
  @IsObject()
  cylinderPrices?: Record<string, number>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  udharLimit?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, example: { lat: 28.6139, lng: 77.209 } })
  @IsOptional()
  @IsObject()
  location?: { lat: number; lng: number };
}
