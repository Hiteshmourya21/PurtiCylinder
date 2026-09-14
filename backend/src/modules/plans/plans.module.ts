import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Plan, PlanSchema } from './schemas/plan.schema';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PLAN_REPOSITORY } from './repositories/plan.repository';
import { MongoosePlanRepository } from './repositories/plan.repository.mongoose';

@Module({
  imports: [MongooseModule.forFeature([{ name: Plan.name, schema: PlanSchema }]), IdentifiersModule],
  controllers: [PlansController],
  providers: [PlansService, { provide: PLAN_REPOSITORY, useClass: MongoosePlanRepository }],
  exports: [PlansService],
})
export class PlansModule {}
