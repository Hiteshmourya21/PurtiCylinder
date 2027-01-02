import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';

export class SubmitHandoverDto {
  @ApiProperty({ example: 5300, description: 'The cash the agent gives to the agency.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100_000_000)
  amount: number;
}
