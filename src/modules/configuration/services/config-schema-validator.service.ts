import { Injectable } from '@nestjs/common';
import * as Joi from 'joi';
import { LoggerService } from '../../common/services/logger.service';
import { InvalidConfigurationError } from '../../common/exceptions/custom.exceptions';

/**
 * Schema for Git identity validation
 */
const gitIdentitySchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
});

/**
 * Schema for repository visibility validation
 */
const repositoryVisibilitySchema = Joi.string()
  .valid('public', 'private', 'internal')
  .default('private');

/**
 * Schema for Git platform type validation
 */
const gitPlatformSchema = Joi.string()
  .valid('github', 'gitlab', 'bitbucket', 'local')
  .required();

/**
 * Schema for project validation
 */
const projectSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  description: Joi.string().allow('').optional(),
  gitPlatform: gitPlatformSchema,
  repositoryUrl: Joi.string().uri().required(),
  repositoryPath: Joi.string().optional(),
  defaultBranch: Joi.string().default('main'),
  visibility: repositoryVisibilitySchema,
  token: Joi.string().optional(),
  tags: Joi.array().items(Joi.string()).default([]),
  createdAt: Joi.date().default(() => new Date()),
  updatedAt: Joi.date().default(() => new Date()),
});

/**
 * Schema for developer validation
 */
const developerSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  gitIdentities: Joi.array().items(gitIdentitySchema).min(1).required(),
  role: Joi.string().allow('').optional(),
  team: Joi.string().allow('').optional(),
  active: Joi.boolean().default(true),
  createdAt: Joi.date().default(() => new Date()),
  updatedAt: Joi.date().default(() => new Date()),
});

/**
 * Schema for complete YAML configuration validation
 */
const yamlConfigSchema = Joi.object({
  projects: Joi.array().items(projectSchema).min(1).required(),
  developers: Joi.array().items(developerSchema).min(1).required(),
  settings: Joi.object({
    defaultTimeZone: Joi.string().default('UTC'),
    defaultLanguage: Joi.string().default('es'),
    aiProvider: Joi.string().valid('gemini', 'claude', 'openai').default('gemini'),
    cacheEnabled: Joi.boolean().default(true),
    cacheTTL: Joi.number().min(0).default(300), // 5 minutes in seconds
  }).optional(),
});

/**
 * Service for validating YAML configuration against schemas
 * Uses Joi for robust schema validation
 */
@Injectable()
export class ConfigSchemaValidator {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(ConfigSchemaValidator.name);
  }

  /**
   * Validate complete YAML configuration
   * @param config Configuration object to validate
   * @returns Validated and sanitized configuration
   * @throws InvalidConfigurationError if validation fails
   */
  validateYamlConfig(config: any): any {
    this.logger.debug('Validating YAML configuration');

    const { error, value } = yamlConfigSchema.validate(config, {
      abortEarly: false, // Collect all errors
      stripUnknown: true, // Remove unknown properties
    });

    if (error) {
      const errorMessages = error.details
        .map((detail) => detail.message)
        .join('; ');

      this.logger.error(`Configuration validation failed: ${errorMessages}`);
      throw new InvalidConfigurationError(errorMessages);
    }

    this.logger.log('Configuration validation successful');
    return value;
  }

  /**
   * Validate a single project configuration
   * @param project Project object to validate
   * @returns Validated project
   * @throws InvalidConfigurationError if validation fails
   */
  validateProject(project: any): any {
    this.logger.debug(`Validating project: ${project?.id || 'unknown'}`);

    const { error, value } = projectSchema.validate(project, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errorMessages = error.details
        .map((detail) => detail.message)
        .join('; ');

      throw new InvalidConfigurationError(
        `Project validation failed: ${errorMessages}`,
      );
    }

    return value;
  }

  /**
   * Validate a single developer configuration
   * @param developer Developer object to validate
   * @returns Validated developer
   * @throws InvalidConfigurationError if validation fails
   */
  validateDeveloper(developer: any): any {
    this.logger.debug(`Validating developer: ${developer?.id || 'unknown'}`);

    const { error, value } = developerSchema.validate(developer, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errorMessages = error.details
        .map((detail) => detail.message)
        .join('; ');

      throw new InvalidConfigurationError(
        `Developer validation failed: ${errorMessages}`,
      );
    }

    return value;
  }

  /**
   * Validate array of projects
   * @param projects Array of projects to validate
   * @returns Array of validated projects
   */
  validateProjects(projects: any[]): any[] {
    return projects.map((project) => this.validateProject(project));
  }

  /**
   * Validate array of developers
   * @param developers Array of developers to validate
   * @returns Array of validated developers
   */
  validateDevelopers(developers: any[]): any[] {
    return developers.map((developer) => this.validateDeveloper(developer));
  }

  /**
   * Validate Git identity
   * @param identity Git identity to validate
   * @returns Validated identity
   */
  validateGitIdentity(identity: any): any {
    const { error, value } = gitIdentitySchema.validate(identity, {
      stripUnknown: true,
    });

    if (error) {
      throw new InvalidConfigurationError(
        `Git identity validation failed: ${error.message}`,
      );
    }

    return value;
  }

  /**
   * Check if configuration is valid without throwing
   * @param config Configuration to check
   * @returns true if valid, false otherwise
   */
  isValid(config: any): boolean {
    const { error } = yamlConfigSchema.validate(config, {
      abortEarly: true,
    });

    return !error;
  }

  /**
   * Get validation errors without throwing
   * @param config Configuration to validate
   * @returns Array of error messages, empty if valid
   */
  getValidationErrors(config: any): string[] {
    const { error } = yamlConfigSchema.validate(config, {
      abortEarly: false,
    });

    if (!error) {
      return [];
    }

    return error.details.map((detail) => detail.message);
  }
}
