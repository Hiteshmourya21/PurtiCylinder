import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';

export class LegalConsentDto {
  // The version the person was shown (frontend constant/legal.ts).
  @ApiProperty({ example: '2026-12-20' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  version: string;

  // The language they read it in.
  @ApiProperty({ enum: ['en', 'hi'] })
  @IsIn(['en', 'hi'])
  locale: 'en' | 'hi';
}
