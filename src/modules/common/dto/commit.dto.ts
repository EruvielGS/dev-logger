import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsDate, IsNumber, IsEmail, IsArray } from 'class-validator';

/**
 * DTO for representing a Git commit
 */
export class CommitDto {
  @ApiProperty({ description: 'Commit hash' })
  @IsString()
  hash: string;

  @ApiProperty({ description: 'Commit message' })
  @IsString()
  message: string;

  @ApiProperty({ description: 'Author name' })
  @IsString()
  authorName: string;

  @ApiProperty({ description: 'Author email' })
  @IsEmail()
  authorEmail: string;

  @ApiProperty({ description: 'Commit date' })
  @IsDate()
  date: Date;

  @ApiProperty({ description: 'Repository name' })
  @IsString()
  repository: string;

  @ApiProperty({ description: 'Files changed', type: [String] })
  @IsArray()
  @IsString({ each: true })
  filesChanged: string[];

  @ApiProperty({ description: 'Lines added' })
  @IsNumber()
  linesAdded: number;

  @ApiProperty({ description: 'Lines deleted' })
  @IsNumber()
  linesDeleted: number;
}
