/**
 * Git platform types
 */
export enum GitPlatformType {
  LOCAL = 'local',
  GITLAB = 'gitlab',
  GITHUB = 'github',
  BITBUCKET = 'bitbucket',
}

/**
 * Commit filter options
 */
export interface CommitOptions {
  since?: Date;
  until?: Date;
  author?: string;
  branch?: string;
  maxCount?: number;
}

/**
 * Pull Request / Merge Request options
 */
export interface PROptions {
  state?: 'open' | 'closed' | 'merged' | 'all';
  author?: string;
  maxCount?: number;
}

/**
 * Merge Request / Pull Request
 */
export interface MergeRequest {
  id: number;
  iid: number;
  title: string;
  description: string;
  state: 'opened' | 'closed' | 'merged';
  author: {
    name: string;
    email: string;
  };
  createdAt: Date;
  mergedAt?: Date;
  sourceBranch: string;
  targetBranch: string;
  commits: string[]; // commit hashes
  labels?: string[];
  assignees?: string[];
  reviewers?: string[];
}

/**
 * Repository information
 */
export interface RepositoryInfo {
  id: string;
  name: string;
  description?: string;
  url: string;
  defaultBranch: string;
  visibility: 'public' | 'private' | 'internal';
}
