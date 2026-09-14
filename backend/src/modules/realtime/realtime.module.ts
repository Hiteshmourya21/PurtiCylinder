import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module';
import { RealtimeGateway } from './realtime.gateway';

// JwtModule.register({}) with no default secret, matching AuthModule's own
// pattern — every verify() call here passes the secret explicitly instead
// (see RealtimeGateway.handleConnection), same as AuthService/JwtStrategy do.
@Module({
  imports: [JwtModule.register({}), UsersModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
