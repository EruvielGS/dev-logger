import { Injectable } from '@nestjs/common';
import {
  IGitPlatform,
  CommitOptions,
  PROptions,
  MergeRequest,
  RepositoryInfo,
  GitPlatformType,
  PlatformConfig,
} from '../../interfaces';
import { GitCommitInfo, FileChange } from '../local-git.service';
import { FileTypeAnalyzer } from '../file-type-analyzer.service';
import { LoggerService } from '../../../common/services/logger.service';

/**
 * Bitbucket platform service (basic implementation)
 */
@Injectable()
export class BitbucketService implements IGitPlatform {
  private config: PlatformConfig;
  private baseUrl: string;

  constructor(
    private readonly fileTypeAnalyzer: FileTypeAnalyzer,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext(BitbucketService.name);
  }

  /**
   * Configure Bitbucket client
   */
  configure(config: PlatformConfig): void {
    this.config = config;
    this.baseUrl = config.baseUrl || 'https://api.bitbucket.org/2.0';
    this.logger.log(`Bitbucket client configured for: ${this.baseUrl}`);
  }

  /**
   * Get commits from Bitbucket repository
   * identifier format: "workspace/repo"
   */
  async getCommits(
    identifier: string,
    options?: CommitOptions,
  ): Promise<GitCommitInfo[]> {
    const [workspace, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching commits for ${workspace}/${repo}`);

    try {
      const url = `${this.baseUrl}/repositories/${workspace}/${repo}/commits`;
      const response = await this.fetchWithAuth(url);
      const data = await response.json();

      const commits: GitCommitInfo[] = data.values.map((commit: any) => ({
        hash: commit.hash,
        message: commit.message,
        email: commit.author?.user?.email || commit.author?.raw || '',
        authorName: commit.author?.user?.display_name || commit.author?.raw || '',
        date: new Date(commit.date),
        filesChanged: 0, // Bitbucket requires additional API call for file stats
        linesAdded: 0,
        linesDeleted: 0,
        files: [],
      }));

      this.logger.log(`Found ${commits.length} commits`);
      return commits;
    } catch (error) {
      this.logger.error(`Error fetching commits: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch commits from Bitbucket: ${error.message}`);
    }
  }

  /**
   * Get Pull Requests from Bitbucket repository
   */
  async getPullRequests(
    identifier: string,
    options?: PROptions,
  ): Promise<MergeRequest[]> {
    const [workspace, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching pull requests for ${workspace}/${repo}`);

    try {
      const url = `${this.baseUrl}/repositories/${workspace}/${repo}/pullrequests`;
      const response = await this.fetchWithAuth(url);
      const data = await response.json();

      const prs: MergeRequest[] = data.values.map((pr: any) => ({
        id: pr.id,
        iid: pr.id,
        title: pr.title,
        description: pr.description || '',
        state: pr.state === 'OPEN' ? 'opened' : pr.state === 'MERGED' ? 'merged' : 'closed',
        author: {
          name: pr.author?.display_name || '',
          email: pr.author?.email || '',
        },
        createdAt: new Date(pr.created_on),
        mergedAt: pr.merge_commit ? new Date(pr.updated_on) : undefined,
        sourceBranch: pr.source?.branch?.name || '',
        targetBranch: pr.destination?.branch?.name || '',
        commits: [],
        labels: [],
        assignees: pr.reviewers?.map((r: any) => r.display_name) || [],
        reviewers: pr.reviewers?.map((r: any) => r.display_name) || [],
      }));

      this.logger.log(`Found ${prs.length} pull requests`);
      return prs;
    } catch (error) {
      this.logger.error(`Error fetching pull requests: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch pull requests from Bitbucket: ${error.message}`);
    }
  }

  /**
   * Get repository information
   */
  async getRepositoryInfo(identifier: string): Promise<RepositoryInfo> {
    const [workspace, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching repository info for ${workspace}/${repo}`);

    try {
      const url = `${this.baseUrl}/repositories/${workspace}/${repo}`;
      const response = await this.fetchWithAuth(url);
      const data = await response.json();

      return {
        id: data.uuid,
        name: data.name,
        description: data.description || undefined,
        url: data.links?.html?.href || '',
        defaultBranch: data.mainbranch?.name || 'main',
        visibility: data.is_private ? 'private' : 'public',
      };
    } catch (error) {
      this.logger.error(`Error fetching repository info: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch repository info from Bitbucket: ${error.message}`);
    }
  }

  /**
   * Validate access to repository
   */
  async validateAccess(identifier: string): Promise<boolean> {
    try {
      const [workspace, repo] = this.parseIdentifier(identifier);
      const url = `${this.baseUrl}/repositories/${workspace}/${repo}`;
      const response = await this.fetchWithAuth(url);
      return response.ok;
    } catch (error) {
      this.logger.warn(`Access validation failed for ${identifier}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get platform type
   */
  getPlatformType(): GitPlatformType {
    return GitPlatformType.BITBUCKET;
  }

  /**
   * Parse identifier format "workspace/repo"
   */
  private parseIdentifier(identifier: string): [string, string] {
    const parts = identifier.split('/');
    if (parts.length !== 2) {
      throw new Error(
        `Invalid Bitbucket identifier format. Expected "workspace/repo", got "${identifier}"`,
      );
    }
    return [parts[0], parts[1]];
  }

  /**
   * Fetch with authentication
   */
  private async fetchWithAuth(url: string): Promise<Response> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.config.accessToken) {
      headers['Authorization'] = `Bearer ${this.config.accessToken}`;
    }

    return fetch(url, { headers });
  }
}
