import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Counter, CounterSchema } from './counter.schema';
import { Agency, AgencySchema } from '../../modules/agencies/schemas/agency.schema';
import { IdGeneratorService } from './id-generator.service';

// Shared, imported by every module whose services create documents (see
// id-generator.service.ts). Registers Agency too, since IdGeneratorService
// needs it for the custom-agency-ID uniqueness check.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Counter.name, schema: CounterSchema },
      { name: Agency.name, schema: AgencySchema },
    ]),
  ],
  providers: [IdGeneratorService],
  exports: [IdGeneratorService],
})
export class IdentifiersModule {}
