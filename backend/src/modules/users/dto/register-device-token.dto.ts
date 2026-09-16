import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDeviceTokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  token: string;

  // Set when the native shell's own last-sent token differs from this one —
  // FCM rotates tokens (reinstall, data clear, Firebase Installation reset).
  // Lets the backend swap the stale token out instead of accumulating it
  // forever alongside the new one — see App/src/push/registerPush.ts.
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  previousToken?: string;
}
