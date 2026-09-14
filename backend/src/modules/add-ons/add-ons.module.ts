import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AddOn, AddOnSchema } from './schemas/add-on.schema';
import { AddOnsService } from './add-ons.service';
import { AddOnsController } from './add-ons.controller';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { ADD_ON_REPOSITORY } from './repositories/add-on.repository';
import { MongooseAddOnRepository } from './repositories/add-on.repository.mongoose';

@Module({
  imports: [MongooseModule.forFeature([{ name: AddOn.name, schema: AddOnSchema }]), IdentifiersModule],
  controllers: [AddOnsController],
  providers: [AddOnsService, { provide: ADD_ON_REPOSITORY, useClass: MongooseAddOnRepository }],
  exports: [AddOnsService],
})
export class AddOnsModule {}
