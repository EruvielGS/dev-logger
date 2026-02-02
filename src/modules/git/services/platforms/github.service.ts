import { Injectable } from '@nestjs/common';
import { Octokit } from '@octokit/rest';
import {
  IGitPlatform,
  CommitOptions,
  PROptions,
  MergeRequest,
  RepositoryInfo,
  GitPlatformType,
  PlatformConfig,
  CommitWithDiff,
} from '../../interfaces';
import { GitCommitInfo, FileChange } from '../local-git.service';
import { FileTypeAnalyzer } from '../file-type-analyzer.service';
import { LoggerService } from '../../../common/services/logger.service';
import { CommitDiffService } from '../commit-diff.service';

/**
 * GitHub platform service
 */
@Injectable()
export class GitHubService implements IGitPlatform {
  private client: Octokit;
  private config: PlatformConfig;

  constructor(
    private readonly fileTypeAnalyzer: FileTypeAnalyzer,
    private readonly logger: LoggerService,
    private readonly diffService: CommitDiffService,
  ) {
    this.logger.setContext(GitHubService.name);
  }

  /**
   * Configure GitHub client
   */
  configure(config: PlatformConfig): void {
    this.config = config;
    this.client = new Octokit({
      auth: config.accessToken,
      baseUrl: config.baseUrl || 'https://api.github.com',
    });
    this.logger.log(`GitHub client configured for: ${config.baseUrl || 'https://api.github.com'}`);
  }

  /**
   * Get commits from GitHub repository
   * identifier format: "owner/repo"
   */
  async getCommits(identifier: string, options?: CommitOptions): Promise<GitCommitInfo[]> {
    const [owner, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching commits for ${owner}/${repo}`);

    try {
      const commits = await this.client.repos.listCommits({
        owner,
        repo,
        since: options?.since?.toISOString(),
        until: options?.until?.toISOString(),
        sha: options?.branch,
        author: options?.author,
        per_page: Math.min(options?.maxCount || 100, 100),
      });

      this.logger.log(`Found ${commits.data.length} commits`);

      // Get detailed information for each commit
      const gitCommits: GitCommitInfo[] = [];

      for (const commit of commits.data) {
        const commitDetail = await this.client.repos.getCommit({
          owner,
          repo,
          ref: commit.sha,
        });

        const files: FileChange[] = commitDetail.data.files
          ? commitDetail.data.files.map((file) => ({
              file: file.filename,
              type: this.fileTypeAnalyzer.classifyFile(file.filename),
              insertions: file.additions,
              deletions: file.deletions,
            }))
          : [];

        gitCommits.push({
          hash: commit.sha,
          author: commit.commit.author?.name || '',
          email: commit.commit.author?.email || '',
          date: new Date(commit.commit.author?.date || new Date()),
          message: commit.commit.message,
          filesChanged: commitDetail.data.files?.length || 0,
          linesAdded: commitDetail.data.stats?.additions || 0,
          linesDeleted: commitDetail.data.stats?.deletions || 0,
          files,
        });

        if (options?.maxCount && gitCommits.length >= options.maxCount) {
          break;
        }
      }

      return gitCommits;
    } catch (error) {
      this.logger.error(`Error fetching commits: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch commits from GitHub: ${error.message}`);
    }
  }

  /**
   * NEW: Get commits with full diffs for detailed analysis
   */
  async getCommitsWithDiffs(
    identifier: string,
    options?: CommitOptions,
  ): Promise<CommitWithDiff[]> {
    const [owner, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching commits with diffs for ${owner}/${repo}`);

    // First get basic commits
    const basicCommits = await this.getCommits(identifier, options);

    // Then enrich with diffs
    const commitsWithDiffs: CommitWithDiff[] = [];

    for (const commit of basicCommits) {
      const commitWithDiff = await this.diffService.getGitHubCommitWithDiff(
        this.client,
        owner,
        repo,
        commit.hash,
        commit,
      );
      commitsWithDiffs.push(commitWithDiff);
    }

    this.logger.log(`Enriched ${commitsWithDiffs.length} commits with diffs`);
    return commitsWithDiffs;
  }

  /**
   * Get Pull Requests from GitHub repository
   */
  async getPullRequests(identifier: string, options?: PROptions): Promise<MergeRequest[]> {
    const [owner, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching pull requests for ${owner}/${repo}`);

    try {
      const prs = await this.client.pulls.list({
        owner,
        repo,
        state: this.mapState(options?.state),
        per_page: Math.min(options?.maxCount || 100, 100),
      });

      this.logger.log(`Found ${prs.data.length} pull requests`);

      return prs.data.map((pr) => ({
        id: pr.id,
        iid: pr.number,
        title: pr.title,
        description: pr.body || '',
        state: pr.state === 'open' ? 'opened' : pr.merged_at ? 'merged' : 'closed',
        author: {
          name: pr.user?.login || '',
          email: '', // GitHub doesn't provide email in PR list
        },
        createdAt: new Date(pr.created_at),
        mergedAt: pr.merged_at ? new Date(pr.merged_at) : undefined,
        sourceBranch: pr.head.ref,
        targetBranch: pr.base.ref,
        commits: [], // Would need additional API call
        labels: pr.labels.map((l) => (typeof l === 'string' ? l : l.name || '')),
        assignees: pr.assignees?.map((a) => a.login) || [],
        reviewers: pr.requested_reviewers?.map((r) => ('login' in r ? r.login : '')) || [],
      }));
    } catch (error) {
      this.logger.error(`Error fetching pull requests: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch pull requests from GitHub: ${error.message}`);
    }
  }

  /**
   * Get repository information
   */
  async getRepositoryInfo(identifier: string): Promise<RepositoryInfo> {
    const [owner, repo] = this.parseIdentifier(identifier);
    this.logger.log(`Fetching repository info for ${owner}/${repo}`);

    try {
      const repository = await this.client.repos.get({
        owner,
        repo,
      });

      return {
        id: repository.data.id.toString(),
        name: repository.data.name,
        description: repository.data.description || undefined,
        url: repository.data.html_url,
        defaultBranch: repository.data.default_branch,
        visibility: repository.data.private ? 'private' : 'public',
      };
    } catch (error) {
      this.logger.error(`Error fetching repository info: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch repository info from GitHub: ${error.message}`);
    }
  }

  /**
   * Validate access to repository
   */
  async validateAccess(identifier: string): Promise<boolean> {
    try {
      const [owner, repo] = this.parseIdentifier(identifier);
      await this.client.repos.get({ owner, repo });
      return true;
    } catch (error) {
      this.logger.warn(`Access validation failed for ${identifier}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get platform type
   */
  getPlatformType(): GitPlatformType {
    return GitPlatformType.GITHUB;
  }

  /**
   * Parse identifier format "owner/repo"
   */
  private parseIdentifier(identifier: string): [string, string] {
    const parts = identifier.split('/');
    if (parts.length !== 2) {
      throw new Error(
        `Invalid GitHub identifier format. Expected "owner/repo", got "${identifier}"`,
      );
    }
    return [parts[0], parts[1]];
  }

  /**
   * Map PROptions state to GitHub state
   */
  private mapState(state?: string): 'all' | 'open' | 'closed' {
    if (!state || state === 'merged') return 'all';
    return state as 'all' | 'open' | 'closed';
  }
}
