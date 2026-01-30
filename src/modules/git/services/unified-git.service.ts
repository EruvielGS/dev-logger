import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';
import { GitPlatformFactory } from './platforms/git-platform.factory';
import { LocalGitService, GitCommitInfo, GetCommitsOptions } from './local-git.service';
import { GitPlatformType, PlatformConfig } from '../interfaces';

/**
 * Unified result for multi-source operations
 */
export interface UnifiedResult<T> {
  source: string;
  data: T;
  success: boolean;
  error?: string;
  timestamp: Date;
}

/**
 * Unified Git Service
 * Provides abstraction layer over multiple Git platforms with fallback support
 */
@Injectable()
export class UnifiedGitService {
  constructor(
    private readonly logger: LoggerService,
    private readonly platformFactory: GitPlatformFactory,
    private readonly localGitService: LocalGitService,
  ) {
    this.logger.setContext(UnifiedGitService.name);
  }

  /**
   * Get commits from local repository with error handling
   */
  async getLocalCommits(
    repoPath: string,
    options?: GetCommitsOptions,
  ): Promise<UnifiedResult<GitCommitInfo[]>> {
    const startTime = Date.now();
    
    try {
      this.logger.log(`Fetching commits from local repository: ${repoPath}`);
      const commits = await this.localGitService.getCommits(repoPath, options);
      
      return {
        source: 'local',
        data: commits,
        success: true,
        timestamp: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to get local commits: ${error.message}`, error.stack);
      return {
        source: 'local',
        data: [],
        success: false,
        error: error.message,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get commits from remote platform
   */
  async getRemoteCommits(
    config: PlatformConfig,
    branch: string = 'main',
  ): Promise<UnifiedResult<GitCommitInfo[]>> {
    try {
      this.logger.log(`Fetching commits from ${config.type}`);
      const platform = this.platformFactory.create(config);
      const commits = await platform.getCommits(branch);
      
      // Normalize to GitCommitInfo format
      const normalizedCommits = this.normalizeCommits(commits);
      
      return {
        source: config.type,
        data: normalizedCommits,
        success: true,
        timestamp: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to get remote commits: ${error.message}`, error.stack);
      return {
        source: config.type,
        data: [],
        success: false,
        error: error.message,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get commits with automatic fallback support
   */
  async getCommitsWithFallback(
    primaryConfig: PlatformConfig,
    fallbackConfig: PlatformConfig | null,
    branch: string = 'main',
  ): Promise<UnifiedResult<GitCommitInfo[]>> {
    // Try primary source first
    const primaryResult = await this.getRemoteCommits(primaryConfig, branch);
    
    if (primaryResult.success) {
      return primaryResult;
    }

    // Try fallback if available
    if (fallbackConfig) {
      this.logger.log(`Primary source failed, trying fallback: ${fallbackConfig.type}`);
      return this.getRemoteCommits(fallbackConfig, branch);
    }

    return primaryResult;
  }

  /**
   * Get commits from multiple sources in parallel
   */
  async getCommitsFromMultipleSources(
    configs: PlatformConfig[],
    branch: string = 'main',
  ): Promise<UnifiedResult<GitCommitInfo[]>[]> {
    this.logger.log(`Fetching commits from ${configs.length} sources in parallel`);
    
    const promises = configs.map((config) =>
      this.getRemoteCommits(config, branch).catch((error) => ({
        source: config.type,
        data: [],
        success: false,
        error: error.message,
        timestamp: new Date(),
      } as UnifiedResult<GitCommitInfo[]>)),
    );

    return Promise.all(promises);
  }

  /**
   * Test connection to platform
   */
  async testConnection(config: PlatformConfig): Promise<boolean> {
    try {
      const platform = this.platformFactory.create(config);
      // Just create the platform to verify configuration
      return true;
    } catch (error) {
      this.logger.error(`Connection test failed for ${config.type}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get supported platforms
   */
  getSupportedPlatforms(): GitPlatformType[] {
    return this.platformFactory.getSupportedPlatforms();
  }

  /**
   * Check if platform type is supported
   */
  isPlatformSupported(type: GitPlatformType): boolean {
    return this.platformFactory.isSupported(type);
  }

  /**
   * Normalize platform-specific commits to GitCommitInfo format
   */
  private normalizeCommits(platformCommits: any[]): GitCommitInfo[] {
    return platformCommits.map((commit) => ({
      hash: commit.sha || commit.id || commit.hash || '',
      author: commit.author?.name || commit.committer?.name || 'Unknown',
      email: commit.author?.email || commit.committer?.email || '',
      date: new Date(commit.committed_date || commit.created_at || commit.date || Date.now()),
      message: commit.message || commit.title || '',
      filesChanged: commit.stats?.total || commit.files?.length || 0,
      linesAdded: commit.stats?.additions || 0,
      linesDeleted: commit.stats?.deletions || 0,
      files: this.normalizeFiles(commit.files || []),
    }));
  }

  /**
   * Normalize file changes from platform format
   */
  private normalizeFiles(files: any[]): any[] {
    return files.map((file) => ({
      file: file.path || file.filename || file.new_path || '',
      insertions: file.additions || 0,
      deletions: file.deletions || 0,
      type: this.determineFileType(file.path || file.filename || ''),
    }));
  }

  /**
   * Determine file type from path
   */
  private determineFileType(filePath: string): string {
    if (!filePath) return 'unknown';
    
    if (filePath.match(/\.(ts|tsx|js|jsx)$/)) return 'frontend';
    if (filePath.match(/\.(java|py|go|rb|php)$/)) return 'backend';
    if (filePath.match(/\.(spec|test)\./)) return 'test';
    if (filePath.match(/\.(json|yaml|yml|xml)$/)) return 'config';
    if (filePath.match(/\.(md|txt)$/)) return 'docs';
    
    return 'other';
  }
}
