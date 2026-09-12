import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString } from 'class-validator';

// Deliberately narrower than UpdateUserDto — a user can edit their own
// contact info and locale, but not their own pricing/credit/active-status
// (admin-only fields).
export class UpdateSelfDto {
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

  @ApiProperty({ required: false, enum: ['en', 'hi'] })
  @IsOptional()
  @IsIn(['en', 'hi'])
  locale?: 'en' | 'hi';

  @ApiProperty({ required: false, example: { lat: 28.6139, lng: 77.209 } })
  @IsOptional()
  @IsObject()
  location?: { lat: number; lng: number };
}
