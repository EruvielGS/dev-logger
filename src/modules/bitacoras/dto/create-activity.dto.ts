import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsOptional,
  IsDate,
  IsEnum,
  IsString,
  MinLength,
  MaxLength,
  IsNumber,
  Min,
  Max,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ActivityType } from '../../ai/interfaces';

/**
 * DTO for creating a bitacora activity manually
 */
export class CreateActivityDto {
  @ApiProperty({ description: 'Developer ID', example: 'uuid-here' })
  @IsUUID()
  developerId: string;

  @ApiPropertyOptional({ description: 'Project ID', example: 'uuid-here' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiProperty({ description: 'Activity date', example: '2026-01-25' })
  @IsDate()
  @Type(() => Date)
  date: Date;

  @ApiProperty({
    description: 'Activity type',
    enum: ActivityType,
    example: ActivityType.BACKEND,
  })
  @IsEnum(ActivityType)
  type: ActivityType;

  @ApiProperty({
    description: 'Activity description',
    minLength: 10,
    maxLength: 500,
    example: 'Implemented user authentication system with JWT',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  description: string;

  @ApiPropertyOptional({
    description: 'Additional notes',
    example: 'Used bcrypt for password hashing',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({
    description: 'Hours worked',
    minimum: 0.5,
    maximum: 16,
    example: 3.5,
  })
  @IsNumber()
  @Min(0.5)
  @Max(16)
  hours: number;

  @ApiPropertyOptional({
    description: 'Associated commit hashes',
    type: [String],
    example: ['abc123', 'def456'],
  })
  @IsOptional()
  @IsArray()
  commits?: string[];

  @ApiPropertyOptional({
    description: 'Tags for categorization',
    type: [String],
    example: ['authentication', 'security'],
  })
  @IsOptional()
  @IsArray()
  tags?: string[];
}
