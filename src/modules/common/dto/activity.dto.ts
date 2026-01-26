import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsDate,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsObject,
} from 'class-validator';
import { ActivityType, ConfidenceLevel } from '../enums';

/**
 * DTO for representing a development activity
 */
export class ActivityDto {
  @ApiProperty({ description: 'Activity date' })
  @IsDate()
  date: Date;

  @ApiProperty({ description: 'Activity type', enum: ActivityType })
  @IsEnum(ActivityType)
  type: ActivityType;

  @ApiProperty({ description: 'Activity description' })
  @IsString()
  activity: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ description: 'Hours spent on activity' })
  @IsNumber()
  hours: number;

  @ApiProperty({ description: 'Confidence level', enum: ConfidenceLevel })
  @IsEnum(ConfidenceLevel)
  confidence: ConfidenceLevel;

  @ApiPropertyOptional({ description: 'Whether activity was AI generated' })
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;

  @ApiPropertyOptional({ description: 'Metadata about the activity' })
  @IsOptional()
  @IsObject()
  metadata?: {
    commits?: string[];
    pullRequests?: string[];
    repository?: string;
    aiProvider?: string;
    [key: string]: any;
  };
}
