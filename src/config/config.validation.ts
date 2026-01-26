import * as Joi from 'joi';

/**
 * Validation schema for environment variables
 * Using Joi to ensure all required configuration is present and valid
 */
export const configValidationSchema = Joi.object({
  // Application
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  API_PREFIX: Joi.string().default('api/v1'),

  // Database
  DATABASE_PATH: Joi.string().default('./data/devlogger.sqlite'),

  // Logging
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug')
    .default('info'),

  // JWT (for future authentication)
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRATION: Joi.string().default('7d'),

  // AI Providers (optional - for future sprints)
  GEMINI_API_KEY: Joi.string().optional().allow(''),
  ANTHROPIC_API_KEY: Joi.string().optional().allow(''),
  OPENAI_API_KEY: Joi.string().optional().allow(''),
  AI_PROVIDER_PRIORITY: Joi.string().optional().default('gemini,claude,openai'),

  // Git Integration (optional - for future sprints)
  GITLAB_ACCESS_TOKEN: Joi.string().optional().allow(''),
  GITHUB_ACCESS_TOKEN: Joi.string().optional().allow(''),
  BITBUCKET_ACCESS_TOKEN: Joi.string().optional().allow(''),

  // Calendar Integration (optional - for future sprints)
  GOOGLE_CALENDAR_CLIENT_ID: Joi.string().optional().allow(''),
  GOOGLE_CALENDAR_CLIENT_SECRET: Joi.string().optional().allow(''),
});
