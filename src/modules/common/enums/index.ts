/**
 * Types of activities that can be performed during development
 */
export enum ActivityType {
  BACKEND = 'Backend',
  FRONTEND = 'Frontend',
  DEVOPS = 'DevOps',
  RESEARCH = 'Investigacion tecnica',
  TESTING = 'Testing',
  DOCUMENTATION = 'Documentacion',
  CODE_REVIEW = 'Code Review',
  MEETING = 'Reunion',
  BUGFIX = 'Bugfix',
  REFACTORING = 'Refactoring',
  OTHER = 'Otro',
}

/**
 * Confidence levels for AI-generated content
 */
export enum ConfidenceLevel {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

/**
 * Supported Git platforms
 */
export enum GitPlatform {
  GITLAB = 'gitlab',
  GITHUB = 'github',
  BITBUCKET = 'bitbucket',
  LOCAL = 'local',
}

/**
 * Visibility levels for repositories
 */
export enum RepositoryVisibility {
  PUBLIC = 'public',
  PRIVATE = 'private',
  LOCAL = 'local',
}

/**
 * Status of a timesheet
 */
export enum TimesheetStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

/**
 * AI providers supported
 */
export enum AIProvider {
  GEMINI = 'gemini',
  CLAUDE = 'claude',
  OPENAI = 'openai',
}
