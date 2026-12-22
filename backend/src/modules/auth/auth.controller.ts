import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LimitSignIn } from '../../common/throttling/limits';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { sanitizeUser } from '../../common/utils/sanitize-user.util';
import { AuthService } from './auth.service';
import { RegisterAgencyDto } from './dto/register-agency.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register-agency')
  @Throttle({ default: { ttl: 3_600_000, limit: 10 } })
  async registerAgency(@Body() dto: RegisterAgencyDto) {
    const { accessToken, refreshToken, user } = await this.authService.registerAgency(dto);
    return { accessToken, refreshToken, user: sanitizeUser(user) };
  }

  @Public()
  @Post('login')
  @LimitSignIn()
  async login(@Body() dto: LoginDto) {
    const { accessToken, refreshToken, user } = await this.authService.login(dto);
    return { accessToken, refreshToken, user: sanitizeUser(user) };
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() user: AuthenticatedUser) {
    const record = await this.authService.me(user.userId as string);
    return sanitizeUser(record);
  }

  // Clears this session's slot server-side (admin/delivery-agent single-
  // session enforcement — see AuthService.logout) — a no-op for roles with
  // no session restriction. Previously logout was purely client-side.
  @ApiBearerAuth()
  @Post('logout')
  async logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogoutDto) {
    await this.authService.logout(user.userId as string, dto.platform ?? 'web');
    return { success: true };
  }
}
