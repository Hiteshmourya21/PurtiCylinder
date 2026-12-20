import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class SubmitHandoverDto {
  // Checked key by key in countNotes().
  @ApiProperty({ example: { '500': 10, '100': 3 } })
  @IsObject()
  notes: Record<string, number>;
}
