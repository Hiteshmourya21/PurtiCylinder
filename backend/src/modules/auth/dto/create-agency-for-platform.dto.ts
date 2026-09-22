import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import { RegisterAgencyDto } from './register-agency.dto';
import { AGENCY_ID_PATTERN } from '../../../common/identifiers/id-format.util';

// Platform-admin-only extension of the self-serve signup DTO — a custom
// agency ID can only be set from the utility portal (POST /platform/agencies),
// never at self-serve signup. See AuthService.provisionAgency /
// IdGeneratorService.generateAgencyId.
export class CreateAgencyForPlatformDto extends RegisterAgencyDto {
  @ApiPropertyOptional({
    example: 'purti',
    description: 'Custom agency ID prefix; auto-generated (ag1, ag2, ...) if omitted.',
  })
  @IsOptional()
  @IsString()
  @Matches(AGENCY_ID_PATTERN, {
    message:
      'customId must start with a letter and contain only lowercase letters, digits, and hyphens (2-20 characters).',
  })
  customId?: string;
}
