import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  password: string;

  // Which slot this login claims for the single-session rule (admin/delivery
  // agent only — see AuthService.login). Defaults to 'web' so existing
  // callers (real browsers, and any client that never sends this) behave
  // exactly as before.
  @ApiPropertyOptional({ enum: ['web', 'app'], default: 'web' })
  @IsOptional()
  @IsIn(['web', 'app'])
  platform?: 'web' | 'app';
}
