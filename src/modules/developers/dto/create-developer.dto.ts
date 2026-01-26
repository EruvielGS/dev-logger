import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for Git identity
 */
export class GitIdentityDto {
  @ApiProperty({ description: 'Git email', example: 'john.doe@company.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Git username', example: 'John Doe' })
  @IsString()
  name: string;
}

/**
 * DTO for creating a new developer
 */
export class CreateDeveloperDto {
  @ApiProperty({ description: 'Developer name', example: 'John Doe' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Developer email', example: 'john.doe@company.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Git identities for this developer',
    type: [GitIdentityDto],
    example: [
      { email: 'john.doe@company.com', name: 'John Doe' },
      { email: 'jdoe@personal.com', name: 'jdoe' },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GitIdentityDto)
  gitIdentities: GitIdentityDto[];

  @ApiProperty({ description: 'Squad or team name', example: 'DevTools' })
  @IsString()
  squad: string;

  @ApiProperty({
    description: 'Calendar ID for calendar integration',
    required: false,
    example: 'john.doe@company.com',
  })
  @IsOptional()
  @IsString()
  calendarId?: string;
}
