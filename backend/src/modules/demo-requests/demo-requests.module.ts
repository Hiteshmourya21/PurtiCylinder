import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { MailModule } from '../../common/mail/mail.module';
import { DemoRequestsController } from './demo-requests.controller';
import { DemoRequestsService } from './demo-requests.service';
import { DEMO_REQUEST_REPOSITORY } from './repositories/demo-request.repository';
import { MongooseDemoRequestRepository } from './repositories/demo-request.repository.mongoose';
import { DemoRequest, DemoRequestSchema } from './schemas/demo-request.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: DemoRequest.name, schema: DemoRequestSchema }]),
    IdentifiersModule,
    MailModule,
  ],
  controllers: [DemoRequestsController],
  providers: [
    DemoRequestsService,
    { provide: DEMO_REQUEST_REPOSITORY, useClass: MongooseDemoRequestRepository },
  ],
})
export class DemoRequestsModule {}
