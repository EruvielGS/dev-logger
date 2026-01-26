import { PartialType } from '@nestjs/swagger';
import { CreateActivityDto } from './create-activity.dto';

/**
 * DTO for updating an existing bitacora activity
 * All fields from CreateActivityDto are optional
 */
export class UpdateActivityDto extends PartialType(CreateActivityDto) {}
