import { ApiProperty } from '@nestjs/swagger';

/**
 * File change DTO
 */
export class FileChangeDto {
  @ApiProperty({ description: 'File path' })
  file: string;

  @ApiProperty({ description: 'Lines inserted' })
  insertions: number;

  @ApiProperty({ description: 'Lines deleted' })
  deletions: number;

  @ApiProperty({ description: 'File type classification', required: false })
  type?: string;
}

/**
 * Commit statistics DTO
 */
export class CommitStatisticsDto {
  @ApiProperty({ description: 'Commit hash' })
  hash: string;

  @ApiProperty({ description: 'Author email' })
  authorEmail: string;

  @ApiProperty({ description: 'Author name' })
  authorName: string;

  @ApiProperty({ description: 'Commit date' })
  date: Date;

  @ApiProperty({ description: 'Commit message' })
  message: string;

  @ApiProperty({ description: 'Number of files changed' })
  filesChanged: number;

  @ApiProperty({ description: 'Lines added' })
  linesAdded: number;

  @ApiProperty({ description: 'Lines deleted' })
  linesDeleted: number;

  @ApiProperty({ description: 'File changes', type: [FileChangeDto], required: false })
  files?: FileChangeDto[];

  @ApiProperty({ description: 'Developer ID if matched', required: false })
  developerId?: string;

  @ApiProperty({ description: 'Developer name if matched', required: false })
  developerName?: string;
}
