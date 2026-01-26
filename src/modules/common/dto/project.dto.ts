import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsUrl,
} from 'class-validator';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../enums';

/**
 * DTO for project configuration
 */
export class ProjectDto {
  @ApiProperty({ description: 'Project name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Git platform type', enum: GitPlatform })
  @IsEnum(GitPlatform)
  type: GitPlatform;

  @ApiProperty({ description: 'Repository URL or local path' })
  @IsString()
  repository: string;

  @ApiPropertyOptional({ description: 'Access token for private repositories' })
  @IsOptional()
  @IsString()
  accessToken?: string;

  @ApiProperty({ description: 'Repository visibility', enum: RepositoryVisibility })
  @IsEnum(RepositoryVisibility)
  visibility: RepositoryVisibility;

  @ApiProperty({ description: 'Squad or team name' })
  @IsString()
  squad: string;

  @ApiPropertyOptional({ description: 'AI context for better activity generation' })
  @IsOptional()
  @IsString()
  aiContext?: string;

  @ApiProperty({ description: 'Default activity type', enum: ActivityType })
  @IsEnum(ActivityType)
  defaultType: ActivityType;
}
