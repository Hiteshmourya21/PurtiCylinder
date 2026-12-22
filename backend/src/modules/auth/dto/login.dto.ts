import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class LoginDto {
  // One of the two. Only customers can sign in with their phone.
  @ApiPropertyOptional()
  @ValidateIf((dto: LoginDto) => !dto.phone)
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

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
