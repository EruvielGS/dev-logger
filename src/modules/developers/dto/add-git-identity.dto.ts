import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { GitIdentityDto } from './create-developer.dto';

/**
 * DTO for adding a Git identity to a developer
 */
export class AddGitIdentityDto {
  @ApiProperty({ description: 'Git email', example: 'john.d@contractor.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Git username', example: 'John D.' })
  @IsString()
  name: string;
}
