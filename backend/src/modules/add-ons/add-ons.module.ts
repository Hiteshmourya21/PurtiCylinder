import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AddOn, AddOnSchema } from './schemas/add-on.schema';
import { AddOnsService } from './add-ons.service';
import { AddOnsController } from './add-ons.controller';

@Module({
  imports: [MongooseModule.forFeature([{ name: AddOn.name, schema: AddOnSchema }])],
  controllers: [AddOnsController],
  providers: [AddOnsService],
  exports: [AddOnsService],
})
export class AddOnsModule {}
