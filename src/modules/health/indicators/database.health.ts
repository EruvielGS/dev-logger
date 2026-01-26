import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { DataSource } from 'typeorm';

/**
 * Custom health indicator for database connection
 * Checks if the database is accessible and responsive
 */
@Injectable()
export class DatabaseHealthIndicator extends HealthIndicator {
  constructor(private dataSource: DataSource) {
    super();
  }

  /**
   * Check if database is healthy by running a simple query
   */
  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      // Run a simple query to check database connectivity
      await this.dataSource.query('SELECT 1');

      return this.getStatus(key, true, {
        message: 'Database is responsive',
      });
    } catch (error) {
      throw new HealthCheckError(
        'Database health check failed',
        this.getStatus(key, false, {
          message: error.message,
        }),
      );
    }
  }
}
