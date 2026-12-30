import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { MailModule } from '../../common/mail/mail.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { ManagerActionsModule } from '../manager-actions/manager-actions.module';
import { User, UserSchema } from './schemas/user.schema';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { MyConfigurationController } from './my-configuration.controller';
import { LocationLinksController } from './location-links.controller';
import { LocationLinksService } from './location-links.service';
import { USER_REPOSITORY } from './repositories/user.repository';
import { MongooseUserRepository } from './repositories/user.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    IdentifiersModule,
    MailModule,
    AgenciesModule,
    ManagerActionsModule,
    JwtModule.register({}),
  ],
  controllers: [UsersController, MyConfigurationController, LocationLinksController],
  providers: [
    UsersService,
    LocationLinksService,
    { provide: USER_REPOSITORY, useClass: MongooseUserRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
