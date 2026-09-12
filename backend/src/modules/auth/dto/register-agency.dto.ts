import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterAgencyDto {
  @ApiProperty({ example: 'Sharma Gas Agency' })
  @IsString()
  @MinLength(2)
  agencyName: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  adminName: string;

  @ApiProperty()
  @IsEmail()
  adminEmail: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  adminPassword: string;
}
