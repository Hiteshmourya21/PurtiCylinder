import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';

export class ReturnEmptiesDto {
  @ApiProperty()
  @IsString()
  warehouseId: string;

  @ApiProperty({ example: { '14.2': 5 } })
  @IsObject()
  quantities: Record<string, number>;
}
