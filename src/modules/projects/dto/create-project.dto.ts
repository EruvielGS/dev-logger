import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional } from 'class-validator';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../../common/enums';

/**
 * DTO for creating a new project
 */
export class CreateProjectDto {
  @ApiProperty({ description: 'Project name', example: 'devlogger-backend' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Git platform type',
    enum: GitPlatform,
    example: GitPlatform.LOCAL,
  })
  @IsEnum(GitPlatform)
  type: GitPlatform;

  @ApiProperty({
    description: 'Repository URL or local path',
    example: '/path/to/repository',
  })
  @IsString()
  repository: string;

  @ApiProperty({
    description: 'Access token for private repositories',
    required: false,
  })
  @IsOptional()
  @IsString()
  accessToken?: string;

  @ApiProperty({
    description: 'Repository visibility',
    enum: RepositoryVisibility,
    example: RepositoryVisibility.LOCAL,
  })
  @IsEnum(RepositoryVisibility)
  visibility: RepositoryVisibility;

  @ApiProperty({ description: 'Squad or team name', example: 'DevTools' })
  @IsString()
  squad: string;

  @ApiProperty({
    description: 'AI context for better activity generation',
    required: false,
    example: 'NestJS backend for automated timesheet generation',
  })
  @IsOptional()
  @IsString()
  aiContext?: string;

  @ApiProperty({
    description: 'Default activity type',
    enum: ActivityType,
    example: ActivityType.BACKEND,
  })
  @IsEnum(ActivityType)
  defaultType: ActivityType;
}
