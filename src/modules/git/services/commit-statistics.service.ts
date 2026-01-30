import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';
import { GitCommitInfo } from './local-git.service';

/**
 * Statistics for a single commit
 */
export interface CommitStatistics {
  hash: string;
  author: string;
  date: Date;
  
  // File statistics
  filesChanged: number;
  filesAdded: number;
  filesDeleted: number;
  filesModified: number;
  
  // Line statistics
  linesAdded: number;
  linesDeleted: number;
  linesChanged: number;
  
  // Code churn (lines added + deleted)
  churn: number;
  
  // Net lines (added - deleted)
  netLines: number;
  
  // Impact score (weighted metric)
  impactScore: number;
  
  // File type breakdown
  fileTypeBreakdown: Map<string, number>;
  
  // Complexity indicators
  avgLinesPerFile: number;
  maxLinesInFile: number;
  touchedDirectories: number;
}

/**
 * Aggregated statistics for multiple commits
 */
export interface AggregatedStatistics {
  totalCommits: number;
  totalFilesChanged: number;
  totalLinesAdded: number;
  totalLinesDeleted: number;
  totalChurn: number;
  avgChurnPerCommit: number;
  avgFilesPerCommit: number;
  mostActiveFiles: Array<{ file: string; changes: number }>;
  fileTypeDistribution: Map<string, number>;
  dailyActivity: Map<string, number>;
  authorContributions: Map<string, number>;
}

/**
 * Service for computing detailed statistics from Git commits
 * Provides insights into code changes, churn, and complexity
 */
@Injectable()
export class CommitStatisticsService {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(CommitStatisticsService.name);
  }

  /**
   * Compute statistics for a single commit
   * @param commit Commit information from Git
   * @returns Detailed commit statistics
   */
  computeCommitStatistics(commit: GitCommitInfo): CommitStatistics {
    // Note: For simple stats, we count all files as modified
    // In a real implementation, we'd parse git diff for more details
    const filesAdded = 0; // Not available from basic commit info
    const filesDeleted = 0; // Not available from basic commit info
    const filesModified = commit.filesChanged;

    const linesAdded = commit.linesAdded;
    const linesDeleted = commit.linesDeleted;
    const linesChanged = linesAdded + linesDeleted;
    const churn = linesChanged;
    const netLines = linesAdded - linesDeleted;

    // File type breakdown
    const fileTypeBreakdown = this.computeFileTypeBreakdown(commit.files);

    // Compute average and max lines per file
    const linesPerFile = commit.files
      .map(f => (f.insertions || 0) + (f.deletions || 0))
      .filter(lines => lines > 0);
    
    const avgLinesPerFile = linesPerFile.length > 0
      ? linesPerFile.reduce((sum, lines) => sum + lines, 0) / linesPerFile.length
      : 0;
    
    const maxLinesInFile = linesPerFile.length > 0
      ? Math.max(...linesPerFile)
      : 0;

    // Count unique directories touched
    const directories = new Set(
      commit.files.map(f => this.getDirectory(f.file))
    );

    // Compute impact score (weighted metric)
    const impactScore = this.computeImpactScore({
      filesChanged: commit.filesChanged,
      linesChanged,
      directories: directories.size,
    });

    return {
      hash: commit.hash,
      author: commit.author,
      date: commit.date,
      filesChanged: commit.filesChanged,
      filesAdded,
      filesDeleted,
      filesModified,
      linesAdded,
      linesDeleted,
      linesChanged,
      churn,
      netLines,
      impactScore,
      fileTypeBreakdown,
      avgLinesPerFile,
      maxLinesInFile,
      touchedDirectories: directories.size,
    };
  }

  /**
   * Compute aggregated statistics for multiple commits
   * @param commits Array of commit information
   * @returns Aggregated statistics across all commits
   */
  computeAggregatedStatistics(commits: GitCommitInfo[]): AggregatedStatistics {
    const totalCommits = commits.length;
    
    let totalFilesChanged = 0;
    let totalLinesAdded = 0;
    let totalLinesDeleted = 0;
    
    const fileChangeCounts = new Map<string, number>();
    const fileTypeDistribution = new Map<string, number>();
    const dailyActivity = new Map<string, number>();
    const authorContributions = new Map<string, number>();

    for (const commit of commits) {
      totalFilesChanged += commit.filesChanged;
      totalLinesAdded += commit.linesAdded;
      totalLinesDeleted += commit.linesDeleted;

      // Track file changes
      for (const file of commit.files) {
        const count = fileChangeCounts.get(file.file) || 0;
        fileChangeCounts.set(file.file, count + 1);

        const ext = this.getFileExtension(file.file);
        const typeCount = fileTypeDistribution.get(ext) || 0;
        fileTypeDistribution.set(ext, typeCount + 1);
      }

      // Track daily activity
      const dateKey = commit.date.toISOString().split('T')[0];
      const dailyCount = dailyActivity.get(dateKey) || 0;
      dailyActivity.set(dateKey, dailyCount + 1);

      // Track author contributions
      const authorKey = commit.author;
      const authorCount = authorContributions.get(authorKey) || 0;
      authorContributions.set(authorKey, authorCount + 1);
    }

    const totalChurn = totalLinesAdded + totalLinesDeleted;
    const avgChurnPerCommit = totalCommits > 0 ? totalChurn / totalCommits : 0;
    const avgFilesPerCommit = totalCommits > 0 ? totalFilesChanged / totalCommits : 0;

    // Get most active files (top 10)
    const mostActiveFiles = Array.from(fileChangeCounts.entries())
      .map(([file, changes]) => ({ file, changes }))
      .sort((a, b) => b.changes - a.changes)
      .slice(0, 10);

    return {
      totalCommits,
      totalFilesChanged,
      totalLinesAdded,
      totalLinesDeleted,
      totalChurn,
      avgChurnPerCommit,
      avgFilesPerCommit,
      mostActiveFiles,
      fileTypeDistribution,
      dailyActivity,
      authorContributions,
    };
  }

  /**
   * Compute file type breakdown for commit files
   */
  private computeFileTypeBreakdown(files: any[]): Map<string, number> {
    const breakdown = new Map<string, number>();

    for (const fileChange of files) {
      const ext = this.getFileExtension(fileChange.file);
      const count = breakdown.get(ext) || 0;
      breakdown.set(ext, count + 1);
    }

    return breakdown;
  }

  /**
   * Get file extension from path
   */
  private getFileExtension(path: string): string {
    const parts = path.split('.');
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : 'no-ext';
  }

  /**
   * Get directory from file path
   */
  private getDirectory(path: string): string {
    const parts = path.split('/');
    return parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
  }

  /**
   * Compute impact score based on multiple factors
   * Higher score indicates more impactful changes
   */
  private computeImpactScore(factors: {
    filesChanged: number;
    linesChanged: number;
    directories: number;
  }): number {
    // Weighted formula
    const fileWeight = 1.0;
    const lineWeight = 0.1;
    const directoryWeight = 2.0;

    return (
      factors.filesChanged * fileWeight +
      factors.linesChanged * lineWeight +
      factors.directories * directoryWeight
    );
  }

  /**
   * Identify commits with high churn (potential refactoring or major changes)
   * @param commits Array of commits
   * @param threshold Churn threshold (default: 500 lines)
   * @returns Commits exceeding churn threshold
   */
  identifyHighChurnCommits(
    commits: GitCommitInfo[],
    threshold: number = 500,
  ): Array<{ commit: GitCommitInfo; churn: number }> {
    return commits
      .map(commit => ({
        commit,
        churn: commit.linesAdded + commit.linesDeleted,
      }))
      .filter(item => item.churn > threshold)
      .sort((a, b) => b.churn - a.churn);
  }

  /**
   * Compute commit velocity (commits per day) over time period
   */
  computeVelocity(commits: GitCommitInfo[]): number {
    if (commits.length === 0) return 0;

    const dates = commits.map(c => c.date.getTime());
    const minDate = Math.min(...dates);
    const maxDate = Math.max(...dates);
    
    const daysDiff = (maxDate - minDate) / (1000 * 60 * 60 * 24);
    
    return daysDiff > 0 ? commits.length / daysDiff : commits.length;
  }
}
