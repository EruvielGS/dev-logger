import { PartialType } from '@nestjs/swagger';
import { CreateDeveloperDto } from './create-developer.dto';

/**
 * DTO for updating an existing developer
 * All fields are optional (partial type)
 */
export class UpdateDeveloperDto extends PartialType(CreateDeveloperDto) {}
