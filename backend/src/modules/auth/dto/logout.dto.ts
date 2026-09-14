import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class LogoutDto {
  // Which slot to clear (see AuthService.logout) — must match whatever the
  // client passed as `platform` at login. Defaults to 'web'.
  @ApiPropertyOptional({ enum: ['web', 'app'], default: 'web' })
  @IsOptional()
  @IsIn(['web', 'app'])
  platform?: 'web' | 'app';
}
