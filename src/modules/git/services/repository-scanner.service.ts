import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Repository information
 */
export interface RepositoryInfo {
  path: string;
  name: string;
  isGitRepository: boolean;
  hasRemote: boolean;
  remotesUrl?: string;
  currentBranch?: string;
  lastCommitDate?: Date;
}

/**
 * Scan result with progress tracking
 */
export interface ScanResult {
  scannedDirectories: number;
  repositories: RepositoryInfo[];
  errors: Array<{ path: string; error: string }>;
}

/**
 * Progress callback for scan operations
 */
export type ProgressCallback = (progress: {
  currentPath: string;
  scannedCount: number;
  foundRepos: number;
}) => void;

/**
 * Service for scanning directories recursively to find Git repositories
 * Supports batch processing and progress tracking
 */
@Injectable()
export class RepositoryScannerService {
  private readonly GIT_DIR = '.git';
  private readonly MAX_DEPTH = 10; // Prevent infinite recursion

  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(RepositoryScannerService.name);
  }

  /**
   * Scan directory recursively for Git repositories
   * @param rootPath Root directory to start scanning
   * @param options Scan options
   * @returns Scan result with found repositories
   */
  async scanDirectory(
    rootPath: string,
    options?: {
      maxDepth?: number;
      excludeDirs?: string[];
      onProgress?: ProgressCallback;
    },
  ): Promise<ScanResult> {
    const maxDepth = options?.maxDepth || this.MAX_DEPTH;
    const excludeDirs = options?.excludeDirs || ['node_modules', '.next', 'dist', 'build'];
    const onProgress = options?.onProgress;

    const result: ScanResult = {
      scannedDirectories: 0,
      repositories: [],
      errors: [],
    };

    this.logger.log(`Starting repository scan: ${rootPath}`);

    try {
      await this.scanRecursive(
        rootPath,
        0,
        maxDepth,
        excludeDirs,
        result,
        onProgress,
      );
    } catch (error) {
      this.logger.error(`Scan failed: ${error.message}`, error.stack);
      result.errors.push({ path: rootPath, error: error.message });
    }

    this.logger.log(
      `Scan complete: found ${result.repositories.length} repositories in ${result.scannedDirectories} directories`,
    );

    return result;
  }

  /**
   * Scan multiple root directories in batch
   */
  async scanMultipleDirectories(
    paths: string[],
    options?: {
      maxDepth?: number;
      excludeDirs?: string[];
      onProgress?: ProgressCallback;
    },
  ): Promise<Map<string, ScanResult>> {
    this.logger.log(`Batch scanning ${paths.length} directories`);

    const results = new Map<string, ScanResult>();

    for (const rootPath of paths) {
      try {
        const result = await this.scanDirectory(rootPath, options);
        results.set(rootPath, result);
      } catch (error) {
        this.logger.error(`Failed to scan ${rootPath}: ${error.message}`);
        results.set(rootPath, {
          scannedDirectories: 0,
          repositories: [],
          errors: [{ path: rootPath, error: error.message }],
        });
      }
    }

    return results;
  }

  /**
   * Check if directory is a Git repository
   */
  async isGitRepository(dirPath: string): Promise<boolean> {
    try {
      const gitPath = path.join(dirPath, this.GIT_DIR);
      const stats = await fs.stat(gitPath);
      return stats.isDirectory();
    } catch {
      return false;
    }
  }

  /**
   * Get repository information
   */
  async getRepositoryInfo(dirPath: string): Promise<RepositoryInfo | null> {
    const isGit = await this.isGitRepository(dirPath);

    if (!isGit) {
      return null;
    }

    const name = path.basename(dirPath);
    
    const info: RepositoryInfo = {
      path: dirPath,
      name,
      isGitRepository: true,
      hasRemote: false,
    };

    try {
      // Try to read Git config for remote info
      const configPath = path.join(dirPath, this.GIT_DIR, 'config');
      const configContent = await fs.readFile(configPath, 'utf-8');
      
      // Simple regex to find remote URL
      const remoteMatch = configContent.match(/url\s*=\s*(.+)/);
      if (remoteMatch) {
        info.hasRemote = true;
        info.remotesUrl = remoteMatch[1].trim();
      }

      // Try to read HEAD for current branch
      const headPath = path.join(dirPath, this.GIT_DIR, 'HEAD');
      const headContent = await fs.readFile(headPath, 'utf-8');
      const branchMatch = headContent.match(/ref:\s*refs\/heads\/(.+)/);
      if (branchMatch) {
        info.currentBranch = branchMatch[1].trim();
      }
    } catch (error) {
      this.logger.debug(`Could not read Git metadata for ${dirPath}: ${error.message}`);
    }

    return info;
  }

  /**
   * Recursive scan implementation
   */
  private async scanRecursive(
    currentPath: string,
    depth: number,
    maxDepth: number,
    excludeDirs: string[],
    result: ScanResult,
    onProgress?: ProgressCallback,
  ): Promise<void> {
    // Stop if max depth reached
    if (depth > maxDepth) {
      return;
    }

    result.scannedDirectories++;

    // Report progress
    if (onProgress) {
      onProgress({
        currentPath,
        scannedCount: result.scannedDirectories,
        foundRepos: result.repositories.length,
      });
    }

    try {
      // Check if current directory is a Git repository
      const repoInfo = await this.getRepositoryInfo(currentPath);
      if (repoInfo) {
        result.repositories.push(repoInfo);
        // Don't scan inside Git repositories
        return;
      }

      // Read directory contents
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      // Filter out excluded directories
      const directories = entries.filter(
        entry =>
          entry.isDirectory() &&
          !entry.name.startsWith('.') &&
          !excludeDirs.includes(entry.name),
      );

      // Recursively scan subdirectories
      for (const dir of directories) {
        const subPath = path.join(currentPath, dir.name);
        await this.scanRecursive(
          subPath,
          depth + 1,
          maxDepth,
          excludeDirs,
          result,
          onProgress,
        );
      }
    } catch (error) {
      this.logger.debug(`Error scanning ${currentPath}: ${error.message}`);
      result.errors.push({ path: currentPath, error: error.message });
    }
  }

  /**
   * Validate repository path and get info
   */
  async validateRepository(repoPath: string): Promise<{
    valid: boolean;
    info?: RepositoryInfo;
    error?: string;
  }> {
    try {
      const info = await this.getRepositoryInfo(repoPath);
      
      if (!info) {
        return {
          valid: false,
          error: 'Not a valid Git repository',
        };
      }

      return {
        valid: true,
        info,
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message,
      };
    }
  }

  /**
   * Get summary statistics from scan results
   */
  getScanSummary(results: ScanResult | ScanResult[]): {
    totalRepositories: number;
    withRemote: number;
    localOnly: number;
    totalScanned: number;
    totalErrors: number;
  } {
    const resultArray = Array.isArray(results) ? results : [results];

    let totalRepositories = 0;
    let withRemote = 0;
    let localOnly = 0;
    let totalScanned = 0;
    let totalErrors = 0;

    for (const result of resultArray) {
      totalRepositories += result.repositories.length;
      totalScanned += result.scannedDirectories;
      totalErrors += result.errors.length;

      for (const repo of result.repositories) {
        if (repo.hasRemote) {
          withRemote++;
        } else {
          localOnly++;
        }
      }
    }

    return {
      totalRepositories,
      withRemote,
      localOnly,
      totalScanned,
      totalErrors,
    };
  }
}
