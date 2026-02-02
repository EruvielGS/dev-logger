import { GitCommitInfo } from '../services/local-git.service';

/**
 * Represents a file diff in a commit
 */
export interface FileDiff {
  /** File path */
  path: string;

  /** File type (extension or classification) */
  type: string;

  /** Old file path (in case of rename) */
  oldPath?: string;

  /** Change type: added, modified, deleted, renamed */
  changeType: 'added' | 'modified' | 'deleted' | 'renamed';

  /** Full diff content in unified format */
  diff: string;

  /** Lines added */
  additions: number;

  /** Lines deleted */
  deletions: number;

  /** Total changes */
  changes: number;
}

/**
 * Extended commit information with full diff details
 */
export interface CommitWithDiff extends GitCommitInfo {
  /** Full diffs for all files changed in this commit */
  diffs: FileDiff[];

  /** Total diff size in characters */
  diffSize?: number;

  /** Whether diff was truncated due to size */
  diffTruncated?: boolean;
}

/**
 * Represents individual tasks extracted from a commit
 */
export interface CommitTask {
  /** Task description */
  description: string;

  /** Files involved in this task */
  files: string[];

  /** Task category */
  category: 'implementation' | 'refactor' | 'fix' | 'test' | 'documentation' | 'configuration';

  /** Estimated hours for this specific task */
  estimatedHours: number;

  /** Technical details */
  technicalDetails: string;

  /** Relevant code snippets or context */
  codeContext?: string;
}

/**
 * Analysis result for a commit with multiple tasks
 */
export interface CommitAnalysisWithTasks {
  /** The commit hash */
  commitHash: string;

  /** Overall commit description */
  overallDescription: string;

  /** Individual tasks identified */
  tasks: CommitTask[];

  /** Total estimated hours for all tasks */
  totalHours: number;

  /** Overall activity type */
  activityType: string;

  /** Confidence level */
  confidence: 'high' | 'medium' | 'low';

  /** Tags */
  tags: string[];
}

/**
 * Batch analysis result for multiple commits
 */
export interface BatchCommitAnalysis {
  /** Analysis per commit */
  commits: CommitAnalysisWithTasks[];

  /** Total tasks identified across all commits */
  totalTasks: number;

  /** Total estimated hours */
  totalHours: number;

  /** AI model used */
  aiModel: string;

  /** Processing time in milliseconds */
  processingTime: number;

  /** Whether the result was cached */
  fromCache: boolean;
}
