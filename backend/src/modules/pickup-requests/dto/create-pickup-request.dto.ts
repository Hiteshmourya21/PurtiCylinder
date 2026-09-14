import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsString } from 'class-validator';
import { IsGeneratedId } from '../../../common/identifiers/is-generated-id.decorator';

export class CreatePickupRequestDto {
  @ApiProperty()
  @IsGeneratedId()
  customerId: string;

  @ApiProperty({ type: [String], example: ['14.2'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  cylinderTypes: string[];
}
