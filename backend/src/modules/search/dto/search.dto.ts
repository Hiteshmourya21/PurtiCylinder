import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class SearchDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 60)
  q: string;
}
