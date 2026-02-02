import { ApiProperty } from '@nestjs/swagger';
import { BitacoraActivity } from '../entities/bitacora-activity.entity';

/**
 * Response DTO for generation conflicts (when activities already exist)
 */
export class GenerationConflictResponseDto {
  @ApiProperty({
    description: 'HTTP status code',
    example: 409,
  })
  statusCode: number;

  @ApiProperty({
    description: 'Error message',
    example: 'Activities already exist for this period',
  })
  message: string;

  @ApiProperty({
    description: 'Error type',
    example: 'BITACORA_ALREADY_EXISTS',
  })
  error: string;

  @ApiProperty({
    description: 'Number of existing activities',
    example: 15,
  })
  existingActivitiesCount: number;

  @ApiProperty({
    description: 'Date range of existing activities',
    example: {
      startDate: '2026-01-01T00:00:00Z',
      endDate: '2026-01-31T23:59:59Z',
    },
  })
  period: {
    startDate: string;
    endDate: string;
  };

  @ApiProperty({
    description: 'Developer information',
    example: {
      id: '08d0323c-8ded-4343-95bc-d0ef7ee46618',
      name: 'John Doe',
    },
  })
  developer: {
    id: string;
    name: string;
  };

  @ApiProperty({
    description: 'Project information',
    example: {
      id: '315999ec-1c9b-4fe8-8066-2b480e363493',
      name: 'inter-policies',
    },
  })
  project: {
    id: string;
    name: string;
  };

  @ApiProperty({
    description: 'Suggestion message',
    example: 'Use the regenerate endpoint to update existing activities',
  })
  suggestion: string;
}

/**
 * Response DTO for successful regeneration
 */
export class RegenerationResponseDto {
  @ApiProperty({
    description: 'Success status',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'HTTP status code',
    example: 200,
  })
  statusCode: number;

  @ApiProperty({
    description: 'Success message',
    example: 'Activities regenerated successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Number of activities deleted',
    example: 12,
  })
  deletedCount: number;

  @ApiProperty({
    description: 'Number of activities created',
    example: 15,
  })
  createdCount: number;

  @ApiProperty({
    description: 'Generated activities',
    type: [Object],
  })
  data: BitacoraActivity[];

  @ApiProperty({
    description: 'Timestamp of operation',
    example: '2026-01-30T18:49:45.206Z',
  })
  timestamp: string;
}
