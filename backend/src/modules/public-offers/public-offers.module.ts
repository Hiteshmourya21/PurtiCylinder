import { Module } from '@nestjs/common';
import { AddOnsModule } from '../add-ons/add-ons.module';
import { PlansModule } from '../plans/plans.module';
import { PublicOffersController } from './public-offers.controller';
import { PublicOffersService } from './public-offers.service';

@Module({
  imports: [PlansModule, AddOnsModule],
  controllers: [PublicOffersController],
  providers: [PublicOffersService],
})
export class PublicOffersModule {}
