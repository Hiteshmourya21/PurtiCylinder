import { Module } from '@nestjs/common';
import { MapsController } from './maps.controller';
import { MapsLinkService } from './maps-link.service';

@Module({ controllers: [MapsController], providers: [MapsLinkService] })
export class MapsModule {}
