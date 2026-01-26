import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { GitPlatform, RepositoryVisibility } from '../enums';

/**
 * DTO for Git identity configuration
 */
export class GitIdentityDto {
  @ApiProperty({ description: 'Git email' })
  @IsString()
  email: string;

  @ApiProperty({ description: 'Git username' })
  @IsString()
  name: string;
}

/**
 * DTO for developer configuration
 */
export class DeveloperDto {
  @ApiProperty({ description: 'Developer name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Developer email' })
  @IsString()
  email: string;

  @ApiProperty({ description: 'Git identities for this developer', type: [GitIdentityDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GitIdentityDto)
  gitIdentities: GitIdentityDto[];

  @ApiProperty({ description: 'Squad or team name' })
  @IsString()
  squad: string;

  @ApiPropertyOptional({ description: 'Calendar ID for calendar integration' })
  @IsOptional()
  @IsString()
  calendarId?: string;
}
