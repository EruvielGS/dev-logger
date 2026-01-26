import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  MemoryHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './indicators/database.health';

/**
 * Controller for health check endpoints
 * Provides system health status and readiness checks
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
    private database: DatabaseHealthIndicator,
  ) {}

  /**
   * Basic health check endpoint
   * Returns overall system health status
   */
  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Check system health' })
  @ApiResponse({ status: 200, description: 'System is healthy' })
  @ApiResponse({ status: 503, description: 'System is unhealthy' })
  check() {
    return this.health.check([
      // Check if database is responsive
      () => this.database.isHealthy('database'),

      // Check if heap memory usage is below 150MB
      () => this.memory.checkHeap('memory_heap', 150 * 1024 * 1024),

      // Check if RSS memory usage is below 300MB
      () => this.memory.checkRSS('memory_rss', 300 * 1024 * 1024),

      // Check if disk storage is above 10% free
      () =>
        this.disk.checkStorage('storage', {
          path: process.platform === 'win32' ? 'C:\\' : '/',
          thresholdPercent: 0.9,
        }),
    ]);
  }

  /**
   * Liveness probe endpoint
   * Returns 200 if the application is running
   */
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiResponse({ status: 200, description: 'Application is alive' })
  getLiveness() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Readiness probe endpoint
   * Returns 200 if the application is ready to serve traffic
   */
  @Get('ready')
  @HealthCheck()
  @ApiOperation({ summary: 'Readiness probe' })
  @ApiResponse({ status: 200, description: 'Application is ready' })
  @ApiResponse({ status: 503, description: 'Application is not ready' })
  getReadiness() {
    return this.health.check([
      () => this.database.isHealthy('database'),
    ]);
  }
}
