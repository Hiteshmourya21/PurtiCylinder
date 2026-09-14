import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Agency, AgencySchema } from './schemas/agency.schema';
import { AgenciesService } from './agencies.service';
import { AgenciesController } from './agencies.controller';
import { PlansModule } from '../plans/plans.module';
import { AddOnsModule } from '../add-ons/add-ons.module';
import { AGENCY_REPOSITORY } from './repositories/agency.repository';
import { MongooseAgencyRepository } from './repositories/agency.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Agency.name, schema: AgencySchema }]),
    PlansModule,
    AddOnsModule,
  ],
  controllers: [AgenciesController],
  providers: [AgenciesService, { provide: AGENCY_REPOSITORY, useClass: MongooseAgencyRepository }],
  exports: [AgenciesService],
})
export class AgenciesModule {}
