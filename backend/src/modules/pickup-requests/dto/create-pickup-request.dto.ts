import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsObject, IsOptional, IsString, ValidateIf } from 'class-validator';
import { IsGeneratedId } from '../../../common/identifiers/is-generated-id.decorator';

export class CreatePickupRequestDto {
  @ApiProperty()
  @IsGeneratedId()
  customerId: string;

  @ApiProperty({ required: false, example: { '14.2': 3 }, description: 'How many to collect, per size.' })
  @IsOptional()
  @IsObject()
  quantities?: Record<string, number>;

  // All the customer has of these sizes, as sent by pages opened before `quantities` existed.
  @ApiProperty({ required: false, type: [String], example: ['14.2'] })
  @ValidateIf((dto: CreatePickupRequestDto) => !dto.quantities)
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  cylinderTypes?: string[];
}
