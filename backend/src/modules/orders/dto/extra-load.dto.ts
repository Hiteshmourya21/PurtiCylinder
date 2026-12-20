import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class RequestExtraLoadDto {
  @ApiProperty({ example: { '14.2': 3 } })
  @IsObject()
  quantity: Record<string, number>;

  @ApiProperty({ required: false, description: 'Why the agent wants to carry more.' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class DecideExtraLoadDto {
  @ApiProperty()
  @IsBoolean()
  approve: boolean;

  @ApiProperty({
    required: false,
    description: 'Approve fewer than asked. Omit to approve the full request.',
  })
  @IsOptional()
  @IsObject()
  quantity?: Record<string, number>;
}
