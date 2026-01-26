/**
 * Activity types
 */
export enum ActivityType {
  BACKEND = 'Backend',
  FRONTEND = 'Frontend',
  DEVOPS = 'DevOps',
  TESTING = 'Testing',
  DOCUMENTATION = 'Documentation',
  REFACTORING = 'Refactoring',
  BUGFIX = 'Bugfix',
  FEATURE = 'Feature',
  RESEARCH = 'Research',
  MEETING = 'Meeting',
  CODE_REVIEW = 'Code Review',
}

/**
 * Confidence level
 */
export enum ConfidenceLevel {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

/**
 * Commit analysis result
 */
export interface CommitAnalysis {
  activityDescription: string;
  activityType: ActivityType;
  notes: string;
  estimatedHours: number;
  confidence: ConfidenceLevel;
  tags: string[];
  metadata: {
    filesAnalyzed: number;
    linesChanged: number;
    aiModel: string;
    processingTime: number;
  };
}

/**
 * Activity
 */
export interface Activity {
  date: Date;
  type: ActivityType;
  description: string;
  notes: string;
  hours: number;
  commits: string[]; // commit hashes
  confidence: ConfidenceLevel;
  aiGenerated: boolean;
  aiModel: string;
  tags?: string[];
}

/**
 * Usage statistics
 */
export interface UsageStats {
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCost: number;
  period: {
    start: Date;
    end: Date;
  };
}

/**
 * Cache statistics
 */
export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  size: number;
}
