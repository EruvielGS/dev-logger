import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsDate, IsOptional, IsBoolean, IsString } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for generating bitacora from Git commits
 */
export class GenerateBitacoraDto {
  @ApiProperty({ description: 'Developer ID', example: 'uuid-here' })
  @IsUUID()
  developerId: string;

  @ApiProperty({ description: 'Project ID', example: 'uuid-here' })
  @IsUUID()
  projectId: string;

  @ApiProperty({
    description: 'Start date for commit range',
    example: '2026-01-01',
  })
  @IsDate()
  @Type(() => Date)
  startDate: Date;

  @ApiProperty({
    description: 'End date for commit range',
    example: '2026-01-31',
  })
  @IsDate()
  @Type(() => Date)
  endDate: Date;

  @ApiPropertyOptional({
    description: 'Use AI for analysis',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  useAI?: boolean = true;

  @ApiPropertyOptional({
    description: 'Language for activity generation (es|en)',
    default: 'es',
    example: 'en',
  })
  @IsOptional()
  @IsString()
  lang?: string;

  @ApiPropertyOptional({
    description: 'Git branch to analyze',
    example: 'main',
  })
  @IsOptional()
  @IsString()
  branch?: string;
}
