import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';

export class CollectEmptiesDto {
  @ApiProperty()
  @IsString()
  customerId: string;

  @ApiProperty({ example: { '14.2': 2 } })
  @IsObject()
  quantities: Record<string, number>;
}
