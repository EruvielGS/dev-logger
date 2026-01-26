import { IsEnum, IsOptional, IsString, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GitPlatformType } from '../interfaces';

/**
 * DTO for platform configuration
 */
export class PlatformConfigDto {
  @ApiProperty({
    enum: GitPlatformType,
    description: 'Type of Git platform',
    example: GitPlatformType.GITLAB,
  })
  @IsEnum(GitPlatformType)
  type: GitPlatformType;

  @ApiPropertyOptional({
    description: 'Access token for authentication',
    example: 'glpat-xxxxxxxxxxxxxxxxxxxx',
  })
  @IsString()
  @IsOptional()
  accessToken?: string;

  @ApiPropertyOptional({
    description: 'Base URL for self-hosted instances',
    example: 'https://gitlab.company.com',
  })
  @IsString()
  @IsOptional()
  baseUrl?: string;

  @ApiPropertyOptional({
    description: 'Rate limit (requests per hour)',
    example: 5000,
  })
  @IsNumber()
  @IsOptional()
  rateLimit?: number;
}
