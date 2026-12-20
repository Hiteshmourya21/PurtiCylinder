import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DEMO_REQUEST_STATUSES, DemoRequestStatus } from '../schemas/demo-request.schema';

export class ListDemoRequestsDto {
  /** `open` covers every status that still needs work. Omit for all. */
  @IsOptional()
  @IsIn(['open', ...DEMO_REQUEST_STATUSES])
  status?: 'open' | DemoRequestStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
