import { GitCommitInfo } from '../services/local-git.service';
import {
  CommitOptions,
  PROptions,
  MergeRequest,
  RepositoryInfo,
  GitPlatformType,
} from './git-types.interface';

/**
 * Common interface for all Git platforms
 */
export interface IGitPlatform {
  /**
   * Get commits from repository
   */
  getCommits(
    identifier: string,
    options?: CommitOptions,
  ): Promise<GitCommitInfo[]>;

  /**
   * Get Pull Requests / Merge Requests
   */
  getPullRequests(
    identifier: string,
    options?: PROptions,
  ): Promise<MergeRequest[]>;

  /**
   * Get repository information
   */
  getRepositoryInfo(identifier: string): Promise<RepositoryInfo>;

  /**
   * Validate access to repository
   */
  validateAccess(identifier: string): Promise<boolean>;

  /**
   * Get platform type
   */
  getPlatformType(): GitPlatformType;
}
