import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { CylinderProblemKind, CylinderProblemWish } from '../schemas/cylinder-problem.schema';

export class ReportCylinderProblemDto {
  @ApiProperty()
  @IsString()
  orderId: string;

  @ApiProperty({ example: '14.2' })
  @IsString()
  cylinderType: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ enum: CylinderProblemKind })
  @IsEnum(CylinderProblemKind)
  problem: CylinderProblemKind;

  @ApiProperty({ enum: CylinderProblemWish })
  @IsEnum(CylinderProblemWish)
  wish: CylinderProblemWish;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class AssignCylinderProblemDto {
  @ApiProperty()
  @IsString()
  agentId: string;
}

export class RejectCylinderProblemDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  note: string;
}

export class CompleteCylinderProblemDto {
  @ApiProperty({ example: '1234' })
  @IsString()
  otp: string;
}

export class ReturnFaultyDto {
  @ApiProperty()
  @IsString()
  warehouseId: string;

  @ApiProperty({ example: { '14.2': 1 } })
  @IsObject()
  quantities: Record<string, number>;
}
