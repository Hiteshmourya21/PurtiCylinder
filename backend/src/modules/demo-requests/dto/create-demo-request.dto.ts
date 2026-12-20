import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ORDERS_PER_DAY, OrdersPerDay } from '../schemas/demo-request.schema';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateDemoRequestDto {
  @ApiProperty({ example: 'Mahesh Yadav' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'Yadav Gas Service' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  agencyName: string;

  // Checked as an Indian mobile number in the service.
  @ApiProperty({ example: '98765 43210' })
  @IsString()
  @MaxLength(20)
  phone: string;

  @ApiProperty({ enum: ORDERS_PER_DAY })
  @IsIn(ORDERS_PER_DAY)
  ordersPerDay: OrdersPerDay;

  @ApiProperty({ enum: ['web', 'app'] })
  @IsIn(['web', 'app'])
  source: 'web' | 'app';

  @ApiProperty({ enum: ['en', 'hi'] })
  @IsIn(['en', 'hi'])
  locale: 'en' | 'hi';

  // Hidden trap field: people never see it, so only a bot fills it in.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}
