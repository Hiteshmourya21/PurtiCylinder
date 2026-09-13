import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsMongoId, IsString } from 'class-validator';

export class CreatePickupRequestDto {
  @ApiProperty()
  @IsMongoId()
  customerId: string;

  @ApiProperty({ type: [String], example: ['14.2'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  cylinderTypes: string[];
}
