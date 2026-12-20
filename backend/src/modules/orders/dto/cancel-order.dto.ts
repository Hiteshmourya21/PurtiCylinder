import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelOrderDto {
  // Older app versions send the id in the body too. Accepted and ignored.
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiProperty({ required: false, description: 'Why the order is cancelled — shown on its timeline.' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
