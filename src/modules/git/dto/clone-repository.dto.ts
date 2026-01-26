import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl, IsUUID, IsOptional } from 'class-validator';

/**
 * DTO for cloning a repository
 */
export class CloneRepositoryDto {
  @ApiProperty({ description: 'Project ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ description: 'Repository URL', example: 'https://github.com/org/repo.git' })
  @IsUrl()
  repositoryUrl: string;

  @ApiProperty({ description: 'Access token for private repositories', required: false })
  @IsOptional()
  @IsString()
  accessToken?: string;
}
