import { IsIn } from 'class-validator';
import { CLEAN_UP_MONTHS } from '../delivery-photos.service';

export class CleanUpPhotosDto {
  @IsIn(CLEAN_UP_MONTHS)
  months: number;
}
