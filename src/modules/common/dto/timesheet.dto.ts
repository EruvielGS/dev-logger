import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsDate,
  IsArray,
  IsNumber,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ActivityDto } from './activity.dto';

/**
 * DTO for period information
 */
export class PeriodDto {
  @ApiProperty({ description: 'Start date of the period' })
  @IsDate()
  start: Date;

  @ApiProperty({ description: 'End date of the period' })
  @IsDate()
  end: Date;

  @ApiProperty({ description: 'When the timesheet was generated' })
  @IsDate()
  generatedAt: Date;
}

/**
 * DTO for developer information
 */
export class DeveloperInfoDto {
  @ApiProperty({ description: 'Developer name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Developer squad/team' })
  @IsString()
  squad: string;

  @ApiProperty({ description: 'Developer email' })
  @IsString()
  email: string;
}

/**
 * DTO for timesheet summary statistics
 */
export class TimesheetSummaryDto {
  @ApiProperty({ description: 'Total hours in the timesheet' })
  @IsNumber()
  totalHours: number;

  @ApiProperty({ description: 'Total number of activities' })
  @IsNumber()
  totalActivities: number;

  @ApiProperty({ description: 'Hours grouped by activity type' })
  @IsObject()
  activitiesByType: Record<string, number>;

  @ApiProperty({ description: 'Repositories involved', type: [String] })
  @IsArray()
  @IsString({ each: true })
  repositoriesInvolved: string[];

  @ApiProperty({ description: 'AI generation statistics' })
  @IsObject()
  aiStats: {
    activitiesGenerated: number;
    manualActivities: number;
    averageConfidence: string;
  };
}

/**
 * Complete timesheet DTO
 */
export class TimesheetDto {
  @ApiProperty({ description: 'Period information', type: PeriodDto })
  @ValidateNested()
  @Type(() => PeriodDto)
  period: PeriodDto;

  @ApiProperty({ description: 'Developer information', type: DeveloperInfoDto })
  @ValidateNested()
  @Type(() => DeveloperInfoDto)
  developer: DeveloperInfoDto;

  @ApiProperty({ description: 'List of activities', type: [ActivityDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActivityDto)
  activities: ActivityDto[];

  @ApiProperty({ description: 'Summary statistics', type: TimesheetSummaryDto })
  @ValidateNested()
  @Type(() => TimesheetSummaryDto)
  summary: TimesheetSummaryDto;
}
