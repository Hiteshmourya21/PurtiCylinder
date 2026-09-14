import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PlatformAgenciesController } from './platform-agencies.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from '../users/users.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { MailModule } from '../../common/mail/mail.module';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    UsersModule,
    AgenciesModule,
    WarehousesModule,
    IdentifiersModule,
    PersistenceModule,
    MailModule,
  ],
  controllers: [AuthController, PlatformAgenciesController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
