import { Injectable } from '@nestjs/common';
import { Gitlab } from '@gitbeaker/rest';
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
 * GitLab platform service
 */
@Injectable()
export class GitLabService implements IGitPlatform {
  private client: InstanceType<typeof Gitlab>;
  private config: PlatformConfig;

  constructor(
    private readonly fileTypeAnalyzer: FileTypeAnalyzer,
    private readonly logger: LoggerService,
    private readonly diffService: CommitDiffService,
  ) {
    this.logger.setContext(GitLabService.name);
  }

  /**
   * Configure GitLab client
   */
  configure(config: PlatformConfig): void {
    this.config = config;
    this.client = new Gitlab({
      token: config.accessToken,
      host: config.baseUrl || 'https://gitlab.com',
    });
    this.logger.log(`GitLab client configured for: ${config.baseUrl || 'https://gitlab.com'}`);
  }

  /**
   * Get commits from GitLab project
   */
  async getCommits(projectId: string, options?: CommitOptions): Promise<GitCommitInfo[]> {
    this.logger.log(`Fetching commits for project: ${projectId}`);

    try {
      // If no branch specified, get commits from all branches
      let branches: string[] = [];

      if (options?.branch) {
        branches = [options.branch];
      } else {
        // Get all branches
        this.logger.log(`No branch specified, fetching from all branches`);
        const allBranches = await this.client.Branches.all(projectId);
        branches = allBranches.map((b: any) => b.name);
        this.logger.log(
          `Found ${branches.length} branches: ${branches.slice(0, 5).join(', ')}${branches.length > 5 ? '...' : ''}`,
        );
      }

      // Collect commits from all branches (deduplicate by hash)
      const commitMap = new Map<string, any>();

      for (const branch of branches) {
        try {
          const branchCommits = await this.client.Commits.all(projectId, {
            since: options?.since?.toISOString(),
            until: options?.until?.toISOString(),
            refName: branch,
            maxPages: options?.maxCount ? Math.ceil(options.maxCount / 100) : undefined,
          });

          // Add to map (deduplicates by hash)
          for (const commit of branchCommits) {
            if (!commitMap.has(commit.id)) {
              commitMap.set(commit.id, commit);
            }
          }
        } catch (error) {
          this.logger.warn(`Failed to fetch commits from branch ${branch}: ${error.message}`);
          // Continue with other branches
        }
      }

      const commits = Array.from(commitMap.values());
      this.logger.log(`Found ${commits.length} unique commits across all branches`);

      // Convert GitLab commits to internal format
      const gitCommits: GitCommitInfo[] = [];

      for (const commit of commits) {
        const commitDetail = await this.client.Commits.show(projectId, commit.id);

        const files: FileChange[] =
          commitDetail.stats?.additions && commitDetail.stats?.deletions
            ? [
                {
                  file: 'aggregated', // GitLab doesn't provide file-level stats in all versions
                  type: 'OTHER',
                  insertions: commitDetail.stats.additions,
                  deletions: commitDetail.stats.deletions,
                },
              ]
            : [];

        gitCommits.push({
          hash: commit.id,
          author: commit.author_name as string,
          email: commit.author_email as string,
          date: new Date(commit.created_at as string),
          message: commit.message,
          filesChanged: files.length,
          linesAdded: commitDetail.stats?.additions || 0,
          linesDeleted: commitDetail.stats?.deletions || 0,
          files,
        });

        if (options?.maxCount && gitCommits.length >= options.maxCount) {
          break;
        }
      }

      return gitCommits;
    } catch (error) {
      this.logger.error(`Error fetching commits: ${error.message}`, error.stack);

      // Provide more helpful error messages
      if (error.message?.includes('insufficient_scope')) {
        throw new Error(
          `GitLab token has insufficient permissions. Required scopes: 'api' or 'read_api'. ` +
            `Please create a new token at https://gitlab.com/-/profile/personal_access_tokens with the required scopes.`,
        );
      }

      if (error.message?.includes('401')) {
        throw new Error(
          `GitLab authentication failed. Please verify your access token is valid and not expired.`,
        );
      }

      if (error.message?.includes('404')) {
        throw new Error(
          `GitLab project '${projectId}' not found. Please verify the repository URL and that the token has access to this project.`,
        );
      }

      throw new Error(`Failed to fetch commits from GitLab: ${error.message}`);
    }
  }

  /**NEW: Get commits with full diffs for detailed analysis
   */
  async getCommitsWithDiffs(projectId: string, options?: CommitOptions): Promise<CommitWithDiff[]> {
    this.logger.log(`Fetching commits with diffs for project: ${projectId}`);

    // First get basic commits
    const basicCommits = await this.getCommits(projectId, options);

    // Then enrich with diffs
    const commitsWithDiffs: CommitWithDiff[] = [];

    for (const commit of basicCommits) {
      const commitWithDiff = await this.diffService.getGitLabCommitWithDiff(
        this.client,
        projectId,
        commit.hash,
        commit,
      );
      commitsWithDiffs.push(commitWithDiff);
    }

    this.logger.log(`Enriched ${commitsWithDiffs.length} commits with diffs`);
    return commitsWithDiffs;
  }

  /**
   *
   * Get Merge Requests from GitLab project
   */
  async getPullRequests(projectId: string, options?: PROptions): Promise<MergeRequest[]> {
    this.logger.log(`Fetching merge requests for project: ${projectId}`);

    try {
      const mergeRequests = await this.client.MergeRequests.all({
        projectId,
        state: this.mapState(options?.state),
        authorUsername: options?.author,
        maxPages: options?.maxCount ? Math.ceil(options.maxCount / 100) : undefined,
      });

      this.logger.log(`Found ${mergeRequests.length} merge requests`);

      return mergeRequests.map((mr: any) => ({
        id: mr.id,
        iid: mr.iid,
        title: mr.title,
        description: mr.description || '',
        state: mr.state as 'opened' | 'closed' | 'merged',
        author: {
          name: mr.author.name,
          email: (mr.author.email || '') as string,
        },
        createdAt: new Date(mr.created_at as string),
        mergedAt: mr.merged_at ? new Date(mr.merged_at as string) : undefined,
        sourceBranch: mr.source_branch,
        targetBranch: mr.target_branch,
        commits: [], // Would need additional API call to get commits
        labels: (mr.labels || []) as string[],
        assignees: (mr.assignees || []).map((a: any) => a.name) as string[],
        reviewers: (mr.reviewers || []).map((r: any) => r.name) as string[],
      }));
    } catch (error) {
      this.logger.error(`Error fetching merge requests: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch merge requests from GitLab: ${error.message}`);
    }
  }

  /**
   * Get repository information
   */
  async getRepositoryInfo(projectId: string): Promise<RepositoryInfo> {
    this.logger.log(`Fetching repository info for project: ${projectId}`);

    try {
      const project = await this.client.Projects.show(projectId);

      return {
        id: project.id.toString(),
        name: project.name,
        description: project.description || undefined,
        url: project.web_url as string,
        defaultBranch: project.default_branch as string,
        visibility: project.visibility as 'public' | 'private' | 'internal',
      };
    } catch (error) {
      this.logger.error(`Error fetching repository info: ${error.message}`, error.stack);
      throw new Error(`Failed to fetch repository info from GitLab: ${error.message}`);
    }
  }

  /**
   * Validate access to repository
   */
  async validateAccess(projectId: string): Promise<boolean> {
    try {
      await this.client.Projects.show(projectId);
      return true;
    } catch (error) {
      this.logger.warn(`Access validation failed for project ${projectId}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get platform type
   */
  getPlatformType(): GitPlatformType {
    return GitPlatformType.GITLAB;
  }

  /**
   * Map PROptions state to GitLab state
   */
  private mapState(state?: string): 'opened' | 'closed' | 'merged' | undefined {
    if (!state || state === 'all') return undefined;
    if (state === 'open') return 'opened';
    return state as 'opened' | 'closed' | 'merged';
  }
}
