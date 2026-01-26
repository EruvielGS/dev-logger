import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Exception thrown when a Git repository is not found or cannot be accessed
 */
export class GitRepositoryNotFoundError extends HttpException {
  constructor(repositoryPath: string) {
    super(
      `Git repository not found at path: ${repositoryPath}`,
      HttpStatus.NOT_FOUND,
    );
  }
}

/**
 * Exception thrown when AI service fails to process a request
 */
export class AIServiceError extends HttpException {
  constructor(provider: string, message: string) {
    super(
      `AI service error (${provider}): ${message}`,
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }
}

/**
 * Exception thrown when configuration is invalid or missing
 */
export class InvalidConfigurationError extends HttpException {
  constructor(message: string) {
    super(`Invalid configuration: ${message}`, HttpStatus.BAD_REQUEST);
  }
}

/**
 * Exception thrown when a project is not found
 */
export class ProjectNotFoundError extends HttpException {
  constructor(projectId: string) {
    super(`Project not found: ${projectId}`, HttpStatus.NOT_FOUND);
  }
}

/**
 * Exception thrown when a developer is not found
 */
export class DeveloperNotFoundError extends HttpException {
  constructor(developerId: string) {
    super(`Developer not found: ${developerId}`, HttpStatus.NOT_FOUND);
  }
}

/**
 * Exception thrown when a timesheet is not found
 */
export class TimesheetNotFoundError extends HttpException {
  constructor(timesheetId: string) {
    super(`Timesheet not found: ${timesheetId}`, HttpStatus.NOT_FOUND);
  }
}

/**
 * Exception thrown when timesheet generation fails
 */
export class TimesheetGenerationError extends HttpException {
  constructor(message: string) {
    super(`Timesheet generation failed: ${message}`, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
