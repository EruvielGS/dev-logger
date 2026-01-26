import { Module, Global } from '@nestjs/common';
import { LoggerService } from './services/logger.service';

/**
 * Global module that provides common utilities, services, and helpers
 * Available throughout the entire application without explicit imports
 */
@Global()
@Module({
  providers: [LoggerService],
  exports: [LoggerService],
})
export class CommonModule {}
