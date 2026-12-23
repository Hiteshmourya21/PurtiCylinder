import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersModule } from '../orders/orders.module';
import { DeliveryPhotosController, PhotoStorageController } from './delivery-photos.controller';
import { DeliveryPhotosService } from './delivery-photos.service';
import { PhotoStorageService } from './photo-storage.service';
import { DELIVERY_PHOTO_REPOSITORY } from './repositories/delivery-photo.repository';
import { MongooseDeliveryPhotoRepository } from './repositories/delivery-photo.repository.mongoose';
import { DeliveryPhoto, DeliveryPhotoSchema } from './schemas/delivery-photo.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: DeliveryPhoto.name, schema: DeliveryPhotoSchema }]),
    OrdersModule,
  ],
  controllers: [DeliveryPhotosController, PhotoStorageController],
  providers: [
    DeliveryPhotosService,
    PhotoStorageService,
    { provide: DELIVERY_PHOTO_REPOSITORY, useClass: MongooseDeliveryPhotoRepository },
  ],
  exports: [DeliveryPhotosService],
})
export class DeliveryPhotosModule {}
