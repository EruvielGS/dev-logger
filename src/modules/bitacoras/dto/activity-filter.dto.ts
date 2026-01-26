import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsDate, IsEnum, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { ActivityType } from '../../ai/interfaces';

/**
 * DTO for filtering bitacora activities
 */
export class ActivityFilterDto {
  @ApiPropertyOptional({ description: 'Filter by developer ID' })
  @IsOptional()
  @IsUUID()
  developerId?: string;

  @ApiPropertyOptional({ description: 'Filter by project ID' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ description: 'Filter from this date', example: '2026-01-01' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  startDate?: Date;

  @ApiPropertyOptional({ description: 'Filter to this date', example: '2026-01-31' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  endDate?: Date;

  @ApiPropertyOptional({
    description: 'Filter by activity type',
    enum: ActivityType,
  })
  @IsOptional()
  @IsEnum(ActivityType)
  type?: ActivityType;

  @ApiPropertyOptional({ description: 'Filter by AI generated', example: true })
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;
}
