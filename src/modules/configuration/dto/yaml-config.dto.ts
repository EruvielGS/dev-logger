import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsOptional, IsArray, ValidateNested, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for project configuration in YAML
 */
export class YamlProjectDto {
  @ApiProperty({ description: 'Project name', example: 'devlogger-backend' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Project type (backend, frontend, etc.)', example: 'backend' })
  @IsString()
  type: string;

  @ApiProperty({ description: 'Git repository URL', example: 'https://github.com/org/repo' })
  @IsString()
  repository: string;

  @ApiProperty({ description: 'Git platform', example: 'github', required: false })
  @IsOptional()
  @IsString()
  platform?: string;

  @ApiProperty({ description: 'Repository visibility', example: 'private', required: false })
  @IsOptional()
  @IsString()
  visibility?: string;

  @ApiProperty({ description: 'Squad or team name', example: 'DevTools' })
  @IsString()
  squad: string;

  @ApiProperty({ description: 'Access token for private repositories', required: false })
  @IsOptional()
  @IsString()
  accessToken?: string;

  @ApiProperty({ description: 'AI context for better activity classification', required: false })
  @IsOptional()
  @IsString()
  aiContext?: string;

  @ApiProperty({ description: 'Default activity type', required: false })
  @IsOptional()
  @IsString()
  defaultType?: string;
}

/**
 * DTO for developer Git identity in YAML
 */
export class YamlGitIdentityDto {
  @ApiProperty({ description: 'Git email', example: 'john.doe@company.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Git username', example: 'John Doe' })
  @IsString()
  name: string;
}

/**
 * DTO for developer configuration in YAML
 */
export class YamlDeveloperDto {
  @ApiProperty({ description: 'Developer name', example: 'John Doe' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Developer email', example: 'john.doe@company.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Squad or team name', example: 'DevTools' })
  @IsString()
  squad: string;

  @ApiProperty({ description: 'Calendar ID for calendar integration', required: false })
  @IsOptional()
  @IsString()
  calendarId?: string;

  @ApiProperty({ description: 'Git identities for this developer', type: [YamlGitIdentityDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => YamlGitIdentityDto)
  gitIdentities: YamlGitIdentityDto[];
}

/**
 * DTO for full YAML configuration
 */
export class YamlConfigDto {
  @ApiProperty({ description: 'List of projects', type: [YamlProjectDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => YamlProjectDto)
  projects: YamlProjectDto[];

  @ApiProperty({ description: 'List of developers', type: [YamlDeveloperDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => YamlDeveloperDto)
  developers: YamlDeveloperDto[];
}
