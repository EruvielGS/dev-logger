import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { ConfigService } from '@nestjs/config';

/**
 * Custom logger service using Winston for structured logging
 * Supports multiple transports and log levels
 */
@Injectable()
export class LoggerService implements NestLoggerService {
  private logger: winston.Logger;
  private context?: string;

  constructor(private configService?: ConfigService) {
    this.initializeLogger();
  }

  /**
   * Initialize Winston logger with console and file transports
   */
  private initializeLogger() {
    const logLevel = this.configService?.get<string>('LOG_LEVEL', 'info') || 'info';
    const nodeEnv = this.configService?.get<string>('NODE_ENV', 'development') || 'development';

    const transports: winston.transport[] = [];

    // Console transport - always enabled
    transports.push(
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.colorize(),
          winston.format.printf(({ timestamp, level, message, context, ...meta }) => {
            const contextStr = context ? `[${context}]` : '';
            const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
            return `${timestamp} ${level} ${contextStr} ${message} ${metaStr}`;
          }),
        ),
      }),
    );

    // File transport - production and development
    if (nodeEnv !== 'test') {
      transports.push(
        new DailyRotateFile({
          dirname: 'logs',
          filename: 'devlogger-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '14d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),
      );

      // Error log file
      transports.push(
        new DailyRotateFile({
          dirname: 'logs',
          filename: 'devlogger-error-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          level: 'error',
          maxSize: '20m',
          maxFiles: '14d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),
      );
    }

    this.logger = winston.createLogger({
      level: logLevel,
      transports,
    });
  }

  /**
   * Set the context for subsequent log messages
   */
  setContext(context: string) {
    this.context = context;
  }

  /**
   * Log a message at 'log' level (mapped to 'info')
   */
  log(message: string, context?: string) {
    this.logger.info(message, { context: context || this.context });
  }

  /**
   * Log a message at 'error' level
   */
  error(message: string, trace?: string, context?: string) {
    this.logger.error(message, {
      context: context || this.context,
      trace,
    });
  }

  /**
   * Log a message at 'warn' level
   */
  warn(message: string, context?: string) {
    this.logger.warn(message, { context: context || this.context });
  }

  /**
   * Log a message at 'debug' level
   */
  debug(message: string, context?: string) {
    this.logger.debug(message, { context: context || this.context });
  }

  /**
   * Log a message at 'verbose' level
   */
  verbose(message: string, context?: string) {
    this.logger.verbose(message, { context: context || this.context });
  }
}
