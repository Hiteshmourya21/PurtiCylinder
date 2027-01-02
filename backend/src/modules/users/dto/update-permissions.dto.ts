import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PermissionMode, PermissionOverrides } from '../permissions/personal-permissions';

const MODES: PermissionMode[] = ['off', 'approval', 'allowed'];

/** Null: follow Settings again. A field that is left out does not change. */
export class UpdatePermissionsDto implements PermissionOverrides {
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsBoolean()
  agentsCanTakeOrders?: boolean | null;

  @ApiProperty({ required: false, nullable: true, enum: MODES })
  @IsOptional()
  @IsIn(MODES)
  agentCompleteMode?: PermissionMode | null;

  @ApiProperty({ required: false, nullable: true, enum: MODES })
  @IsOptional()
  @IsIn(MODES)
  pickupWithoutPhoneMode?: PermissionMode | null;

  @ApiProperty({ required: false, nullable: true, enum: MODES })
  @IsOptional()
  @IsIn(MODES)
  extraLoadMode?: PermissionMode | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsBoolean()
  agentsCanSellExtra?: boolean | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsBoolean()
  agentsCanLoadSpare?: boolean | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsBoolean()
  agentsCanCollectUdhar?: boolean | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsBoolean()
  customersCanCancel?: boolean | null;
}
