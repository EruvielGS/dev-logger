import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';
import { CommitWithDiff, FileDiff } from '../interfaces/commit-with-diff.interface';
import { GitCommitInfo } from './local-git.service';
import { Gitlab } from '@gitbeaker/rest';
import { Octokit } from '@octokit/rest';
import { FileTypeAnalyzer } from './file-type-analyzer.service';

/**
 * Service for fetching commit diffs from Git platforms
 * This service extends the functionality to get detailed line-by-line changes
 */
@Injectable()
export class CommitDiffService {
  private readonly MAX_DIFF_SIZE = 500000; // 500KB max per commit
  private readonly MAX_FILE_DIFF_SIZE = 100000; // 100KB max per file

  constructor(
    private readonly logger: LoggerService,
    private readonly fileTypeAnalyzer: FileTypeAnalyzer,
  ) {
    this.logger.setContext(CommitDiffService.name);
  }

  /**
   * Get commit with full diff from GitLab
   */
  async getGitLabCommitWithDiff(
    client: InstanceType<typeof Gitlab>,
    projectId: string,
    commitHash: string,
    baseCommit: GitCommitInfo,
  ): Promise<CommitWithDiff> {
    try {
      this.logger.debug(`Fetching diff for GitLab commit ${commitHash.substring(0, 7)}`);

      // Get commit diff
      const commitDiff = await client.Commits.showDiff(projectId, commitHash);

      const diffs: FileDiff[] = [];
      let totalDiffSize = 0;
      let truncated = false;

      for (const file of commitDiff) {
        const diff = file.diff || '';
        const diffSize = diff.length;
        totalDiffSize += diffSize;

        // Check if we need to truncate
        if (totalDiffSize > this.MAX_DIFF_SIZE || diffSize > this.MAX_FILE_DIFF_SIZE) {
          truncated = true;
          this.logger.warn(`Diff truncated for commit ${commitHash.substring(0, 7)} due to size`);
          break;
        }

        const fileDiff: FileDiff = {
          path: file.new_path as string,
          oldPath: file.old_path !== file.new_path ? (file.old_path as string) : undefined,
          type: this.fileTypeAnalyzer.classifyFile(file.new_path as string),
          changeType: this.determineChangeType(file),
          diff: diff,
          additions: this.countAdditions(diff),
          deletions: this.countDeletions(diff),
          changes: this.countChanges(diff),
        };

        diffs.push(fileDiff);
      }

      return {
        ...baseCommit,
        diffs,
        diffSize: totalDiffSize,
        diffTruncated: truncated,
      };
    } catch (error) {
      this.logger.error(`Failed to fetch diff for commit ${commitHash}: ${error.message}`);
      // Return commit without diffs if fetch fails
      return {
        ...baseCommit,
        diffs: [],
        diffSize: 0,
        diffTruncated: false,
      };
    }
  }

  /**
   * Get commit with full diff from GitHub
   */
  async getGitHubCommitWithDiff(
    client: Octokit,
    owner: string,
    repo: string,
    commitHash: string,
    baseCommit: GitCommitInfo,
  ): Promise<CommitWithDiff> {
    try {
      this.logger.debug(`Fetching diff for GitHub commit ${commitHash.substring(0, 7)}`);

      // Get commit with diff
      const { data } = await client.repos.getCommit({
        owner,
        repo,
        ref: commitHash,
        mediaType: {
          format: 'diff',
        },
      });

      const diffs: FileDiff[] = [];
      let totalDiffSize = 0;
      let truncated = false;

      if (data.files) {
        for (const file of data.files) {
          const patch = file.patch || '';
          const diffSize = patch.length;
          totalDiffSize += diffSize;

          // Check if we need to truncate
          if (totalDiffSize > this.MAX_DIFF_SIZE || diffSize > this.MAX_FILE_DIFF_SIZE) {
            truncated = true;
            this.logger.warn(`Diff truncated for commit ${commitHash.substring(0, 7)} due to size`);
            break;
          }

          const fileDiff: FileDiff = {
            path: file.filename,
            oldPath: file.previous_filename !== file.filename ? file.previous_filename : undefined,
            type: this.fileTypeAnalyzer.classifyFile(file.filename),
            changeType: this.mapGitHubStatus(file.status),
            diff: patch,
            additions: file.additions,
            deletions: file.deletions,
            changes: file.changes,
          };

          diffs.push(fileDiff);
        }
      }

      return {
        ...baseCommit,
        diffs,
        diffSize: totalDiffSize,
        diffTruncated: truncated,
      };
    } catch (error) {
      this.logger.error(`Failed to fetch diff for commit ${commitHash}: ${error.message}`);
      // Return commit without diffs if fetch fails
      return {
        ...baseCommit,
        diffs: [],
        diffSize: 0,
        diffTruncated: false,
      };
    }
  }

  /**
   * Determine change type from GitLab file object
   */
  private determineChangeType(file: any): 'added' | 'modified' | 'deleted' | 'renamed' {
    if (file.new_file) return 'added';
    if (file.deleted_file) return 'deleted';
    if (file.renamed_file) return 'renamed';
    return 'modified';
  }

  /**
   * Map GitHub status to change type
   */
  private mapGitHubStatus(status: string): 'added' | 'modified' | 'deleted' | 'renamed' {
    switch (status) {
      case 'added':
        return 'added';
      case 'removed':
        return 'deleted';
      case 'renamed':
        return 'renamed';
      case 'modified':
      default:
        return 'modified';
    }
  }

  /**
   * Count additions from diff
   */
  private countAdditions(diff: string): number {
    const lines = diff.split('\n');
    return lines.filter((line) => line.startsWith('+')).length;
  }

  /**
   * Count deletions from diff
   */
  private countDeletions(diff: string): number {
    const lines = diff.split('\n');
    return lines.filter((line) => line.startsWith('-')).length;
  }

  /**
   * Count total changes from diff
   */
  private countChanges(diff: string): number {
    return this.countAdditions(diff) + this.countDeletions(diff);
  }

  /**
   * Extract meaningful code context from diff
   * Returns the most significant changes (avoiding noise like imports, formatting)
   */
  extractSignificantChanges(diff: string, maxLines: number = 20): string {
    const lines = diff.split('\n');
    const significantLines: string[] = [];

    // Filter for actual code changes (ignore headers, imports, whitespace)
    for (const line of lines) {
      // Skip diff headers
      if (line.startsWith('@@') || line.startsWith('+++') || line.startsWith('---')) {
        continue;
      }

      // Skip pure whitespace changes
      if (line.trim() === '+' || line.trim() === '-') {
        continue;
      }

      // Skip import statements (often noise)
      if (line.includes('import ') && (line.startsWith('+') || line.startsWith('-'))) {
        continue;
      }

      // Include actual changes
      if (line.startsWith('+') || line.startsWith('-')) {
        significantLines.push(line);

        if (significantLines.length >= maxLines) {
          break;
        }
      }
    }

    return significantLines.join('\n');
  }

  /**
   * Summarize diffs for AI prompt
   * Creates a concise representation of changes suitable for AI analysis
   */
  summarizeDiffs(diffs: FileDiff[]): string {
    const summary: string[] = [];

    for (const diff of diffs) {
      const significantChanges = this.extractSignificantChanges(diff.diff, 10);

      summary.push(`
File: ${diff.path} (${diff.changeType}, ${diff.type})
Changes: +${diff.additions} -${diff.deletions}
${significantChanges ? `Key changes:\n${significantChanges}` : 'No significant changes extracted'}
---`);
    }

    return summary.join('\n');
  }
}
