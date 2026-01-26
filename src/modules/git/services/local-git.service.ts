import { Injectable } from '@nestjs/common';
import simpleGit, { SimpleGit, LogResult, DefaultLogFields } from 'simple-git';
import { LoggerService } from '../../common/services/logger.service';
import * as path from 'path';
import * as fs from 'fs/promises';
import { FileChange } from '../entities/commit.entity';
import { FileTypeAnalyzer } from './file-type-analyzer.service';

// Re-export FileChange for external use
export { FileChange };

/**
 * Options for getting commits
 */
export interface GetCommitsOptions {
  from?: Date;
  to?: Date;
  author?: string;
  maxCount?: number;
}

/**
 * Commit information extracted from Git
 */
export interface GitCommitInfo {
  hash: string;
  author: string;
  email: string;
  date: Date;
  message: string;
  filesChanged: number;
  linesAdded: number;
  linesDeleted: number;
  files: FileChange[];
}

/**
 * Service for interacting with local Git repositories
 */
@Injectable()
export class LocalGitService {
  constructor(
    private readonly logger: LoggerService,
    private readonly fileTypeAnalyzer: FileTypeAnalyzer,
  ) {
    this.logger.setContext(LocalGitService.name);
  }

  /**
   * Check if a directory is a Git repository
   */
  async isGitRepository(repoPath: string): Promise<boolean> {
    try {
      const git: SimpleGit = simpleGit(repoPath);
      await git.checkIsRepo();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Clone a repository
   */
  async cloneRepository(
    repoUrl: string,
    targetPath: string,
    accessToken?: string,
  ): Promise<string> {
    this.logger.log(`Cloning repository: ${repoUrl} to ${targetPath}`);

    try {
      // Create target directory if it doesn't exist
      await fs.mkdir(path.dirname(targetPath), { recursive: true });

      // Inject token into URL if provided
      let cloneUrl = repoUrl;
      if (accessToken) {
        cloneUrl = this.injectTokenIntoUrl(repoUrl, accessToken);
      }

      const git: SimpleGit = simpleGit();
      await git.clone(cloneUrl, targetPath);

      this.logger.log(`Repository cloned successfully: ${targetPath}`);
      return targetPath;
    } catch (error) {
      this.logger.error(`Failed to clone repository: ${error.message}`, error.stack);
      throw new Error(`Failed to clone repository: ${error.message}`);
    }
  }

  /**
   * Get commits from a repository
   */
  async getCommits(
    repoPath: string,
    options: GetCommitsOptions = {},
  ): Promise<GitCommitInfo[]> {
    this.logger.log(`Getting commits from: ${repoPath}`);

    const isRepo = await this.isGitRepository(repoPath);
    if (!isRepo) {
      throw new Error(`Not a valid Git repository: ${repoPath}`);
    }

    try {
      const git: SimpleGit = simpleGit(repoPath);

      // Build git log options
      const logOptions: any = {
        '--all': null,
        '--numstat': null,
      };

      if (options.from) {
        logOptions['--since'] = options.from.toISOString();
      }

      if (options.to) {
        logOptions['--until'] = options.to.toISOString();
      }

      if (options.author) {
        logOptions['--author'] = options.author;
      }

      if (options.maxCount) {
        logOptions['--max-count'] = options.maxCount;
      }

      // Get commits with file stats
      const log: LogResult<DefaultLogFields> = await git.log(logOptions);

      // Parse commits
      const commits: GitCommitInfo[] = [];

      for (const commit of log.all) {
        const commitInfo = await this.parseCommit(git, commit.hash);
        commits.push(commitInfo);
      }

      this.logger.log(`Found ${commits.length} commits`);
      return commits;
    } catch (error) {
      this.logger.error(`Failed to get commits: ${error.message}`, error.stack);
      throw new Error(`Failed to get commits: ${error.message}`);
    }
  }

  /**
   * Parse a single commit and get detailed information
   */
  private async parseCommit(git: SimpleGit, hash: string): Promise<GitCommitInfo> {
    try {
      // Get commit details
      const show = await git.show([
        hash,
        '--numstat',
        '--format=%H%n%an%n%ae%n%aI%n%B',
        '--no-patch',
      ]);

      const lines = show.split('\n');
      const commitHash = lines[0];
      const authorName = lines[1];
      const authorEmail = lines[2];
      const dateString = lines[3];
      
      // Message starts at line 4 until we hit empty line or file stats
      let messageEndIndex = 4;
      while (messageEndIndex < lines.length && lines[messageEndIndex].trim()) {
        messageEndIndex++;
      }
      const message = lines.slice(4, messageEndIndex).join('\n').trim();

      // Get file stats
      const diffSummary = await git.diffSummary([`${hash}^!`]);

      const files: FileChange[] = diffSummary.files.map((file) => {
        const insertions = 'insertions' in file ? file.insertions : 0;
        const deletions = 'deletions' in file ? file.deletions : 0;
        
        return {
          file: file.file,
          insertions,
          deletions,
          type: this.fileTypeAnalyzer.classifyFile(file.file),
        };
      });

      return {
        hash: commitHash,
        author: authorName,
        email: authorEmail,
        date: new Date(dateString),
        message,
        filesChanged: diffSummary.files.length,
        linesAdded: diffSummary.insertions,
        linesDeleted: diffSummary.deletions,
        files,
      };
    } catch (error) {
      this.logger.warn(`Failed to parse commit ${hash}: ${error.message}`);
      
      // Return minimal info if parsing fails
      return {
        hash,
        author: 'Unknown',
        email: 'unknown@unknown.com',
        date: new Date(),
        message: 'Failed to parse commit',
        filesChanged: 0,
        linesAdded: 0,
        linesDeleted: 0,
        files: [],
      };
    }
  }

  /**
   * Inject access token into Git URL
   */
  private injectTokenIntoUrl(url: string, token: string): string {
    try {
      const urlObj = new URL(url);
      urlObj.username = token;
      return urlObj.toString();
    } catch (error) {
      this.logger.warn(`Failed to inject token into URL: ${error.message}`);
      return url;
    }
  }
}
