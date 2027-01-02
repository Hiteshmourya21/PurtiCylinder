import { IsIn, IsOptional } from 'class-validator';
import { IsGeneratedId } from '../../common/identifiers/is-generated-id.decorator';
import { MoneyHistoryDto } from '../money-history/money-history.dto';
import { CYLINDER_HISTORY_GROUPS, CylinderHistoryGroup } from './cylinder-stock.service';

export class CylinderHistoryDto extends MoneyHistoryDto {
  @IsOptional()
  @IsIn(CYLINDER_HISTORY_GROUPS)
  group?: CylinderHistoryGroup;

  @IsOptional()
  @IsGeneratedId()
  warehouseId?: string;
}
