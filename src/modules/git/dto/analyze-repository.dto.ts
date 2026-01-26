import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, IsDateString, IsOptional } from 'class-validator';

/**
 * DTO for analyzing a repository
 */
export class AnalyzeRepositoryDto {
  @ApiProperty({ description: 'Project ID to analyze', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ description: 'Start date for commit analysis', example: '2025-01-01', required: false })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'End date for commit analysis', example: '2025-01-31', required: false })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({ description: 'Author email filter', required: false })
  @IsOptional()
  @IsString()
  authorEmail?: string;
}
