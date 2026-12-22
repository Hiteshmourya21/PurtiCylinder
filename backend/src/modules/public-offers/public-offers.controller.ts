import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PublicOffersService } from './public-offers.service';

@ApiTags('public-offers')
@Controller('public/offers')
export class PublicOffersController {
  constructor(private readonly publicOffers: PublicOffersService) {}

  @Get()
  @Public()
  list() {
    return this.publicOffers.list();
  }
}
