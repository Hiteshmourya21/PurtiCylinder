import { IsDateString, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { IsGeneratedId } from '../../common/identifiers/is-generated-id.decorator';
import { StatementPeriodDto } from '../ledger/dto/statement-period.dto';

export class MoneyHistoryDto extends StatementPeriodDto {
  @IsOptional()
  @IsGeneratedId()
  personId?: string;

  /** Time and id of the last row already shown, always together. */
  @ValidateIf((dto: MoneyHistoryDto) => dto.beforeId !== undefined || dto.beforeAt !== undefined)
  @IsDateString()
  beforeAt?: string;

  @ValidateIf((dto: MoneyHistoryDto) => dto.beforeId !== undefined || dto.beforeAt !== undefined)
  @IsString()
  @MaxLength(100)
  beforeId?: string;
}
