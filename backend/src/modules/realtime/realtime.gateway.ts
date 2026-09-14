import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UsersService } from '../users/users.service';
import { NotificationType } from '../notifications/schemas/notification.schema';

interface AccessTokenPayload {
  sub: string;
}

// Thin invalidation signal only — never the Order/Notification body. The
// client's job on receipt is to invalidate the matching React Query key and
// let the existing REST endpoint (with all its existing auth/shaping logic)
// do the real fetch. See superpower/2026-09-14-2200-rn-shell-and-realtime-
// architecture.md §D — this is the whole point of the design: the socket
// layer never becomes a second source of truth or a second auth system.
export interface RealtimeEvent {
  type: NotificationType;
  notificationId: string;
  relatedOrder: string | null;
  relatedCustomer: string | null;
}

// @WebSocketGateway's options are evaluated at class-definition time (before
// DI runs), so this can't inject ConfigService the way the rest of the app
// does — read process.env directly here, mirroring configuration.ts's own
// corsOrigins logic exactly (and main.ts's app.enableCors call) rather than
// inventing a second CORS convention.
const corsOrigins = (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean);

// Rooms are per-user only (`user:<id>`), not per-agency — every current
// notification call site already resolves individual recipients one at a
// time (e.g. OrdersService.notifyAdmins fans out one doc per admin), so
// nothing today needs a broadcast room. Add one later if a genuine
// agency-wide event shows up.
@WebSocketGateway({ cors: { origin: corsOrigins.length ? corsOrigins : true, credentials: true } })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  // Mirrors JwtStrategy.validate() (auth/strategies/jwt.strategy.ts) — same
  // secret, same isActive check — just invoked directly since a socket
  // handshake doesn't go through Passport's HTTP guard path.
  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) throw new Error('No token provided');

      const payload = this.jwtService.verify<AccessTokenPayload>(token, {
        secret: this.configService.getOrThrow<string>('jwt.accessSecret'),
      });
      const user = await this.usersService.findByIdOrThrow(payload.sub);
      if (!user.isActive) throw new Error('User is not active');

      await client.join(`user:${user._id}`);
    } catch (error) {
      this.logger.debug(`Rejecting socket connection: ${(error as Error).message}`);
      client.disconnect(true);
    }
  }

  emitToUser(userId: string, event: RealtimeEvent): void {
    this.server.to(`user:${userId}`).emit('event', event);
  }
}
