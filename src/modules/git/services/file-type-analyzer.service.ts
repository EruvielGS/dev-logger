import { Injectable } from '@nestjs/common';

/**
 * File type categories
 */
export enum FileType {
  BACKEND = 'backend',
  FRONTEND = 'frontend',
  TEST = 'test',
  CONFIG = 'config',
  DOCS = 'docs',
  OTHER = 'other',
}

/**
 * Service for analyzing and classifying file types
 */
@Injectable()
export class FileTypeAnalyzer {
  private readonly filePatterns: Map<FileType, RegExp[]> = new Map([
    [
      FileType.BACKEND,
      [
        /\.(ts|js|tsx|jsx)$/i, // TypeScript/JavaScript
        /\.(java|kt|scala)$/i, // JVM languages
        /\.(py|pyw)$/i, // Python
        /\.(go)$/i, // Go
        /\.(rb|rake)$/i, // Ruby
        /\.(php)$/i, // PHP
        /\.(cs)$/i, // C#
        /\.(cpp|c|h|hpp)$/i, // C/C++
        /\.(rs)$/i, // Rust
      ],
    ],
    [
      FileType.FRONTEND,
      [
        /\.(vue)$/i, // Vue
        /\.(html|htm)$/i, // HTML
        /\.(css|scss|sass|less)$/i, // Styles
        /\.(jsx|tsx)$/i, // React (también backend pero priorizamos)
      ],
    ],
    [
      FileType.TEST,
      [
        /\.(spec|test)\.(ts|js|tsx|jsx)$/i, // Jest/Mocha
        /\.test\.(py)$/i, // Python tests
        /Test\.(java|kt)$/i, // JUnit
        /__tests__\//i, // Test directories
        /\/tests?\//i, // Test folders
      ],
    ],
    [
      FileType.CONFIG,
      [
        /\.(json|yaml|yml|toml|ini|conf)$/i, // Config files
        /\.(xml)$/i, // XML configs
        /\.(env|env\..+)$/i, // Environment files
        /Dockerfile$/i, // Docker
        /docker-compose/i, // Docker Compose
        /\.config\.(ts|js)$/i, // Config scripts
        /package\.json$/i, // NPM
        /tsconfig\.json$/i, // TypeScript config
      ],
    ],
    [
      FileType.DOCS,
      [
        /\.(md|markdown|txt|rst)$/i, // Documentation
        /README/i, // Readme files
        /CHANGELOG/i, // Changelogs
        /LICENSE/i, // Licenses
      ],
    ],
  ]);

  /**
   * Classify a file by its path
   */
  classifyFile(filePath: string): FileType {
    // Check test patterns first (highest priority)
    if (this.matchesPatterns(filePath, FileType.TEST)) {
      return FileType.TEST;
    }

    // Check frontend patterns
    if (this.matchesPatterns(filePath, FileType.FRONTEND)) {
      return FileType.FRONTEND;
    }

    // Check backend patterns
    if (this.matchesPatterns(filePath, FileType.BACKEND)) {
      return FileType.BACKEND;
    }

    // Check config patterns
    if (this.matchesPatterns(filePath, FileType.CONFIG)) {
      return FileType.CONFIG;
    }

    // Check docs patterns
    if (this.matchesPatterns(filePath, FileType.DOCS)) {
      return FileType.DOCS;
    }

    return FileType.OTHER;
  }

  /**
   * Check if file matches any pattern for a file type
   */
  private matchesPatterns(filePath: string, fileType: FileType): boolean {
    const patterns = this.filePatterns.get(fileType);
    if (!patterns) return false;

    return patterns.some((pattern) => pattern.test(filePath));
  }

  /**
   * Get statistics by file type for a list of files
   */
  getFileTypeStatistics(files: string[]): Record<FileType, number> {
    const stats: Record<FileType, number> = {
      [FileType.BACKEND]: 0,
      [FileType.FRONTEND]: 0,
      [FileType.TEST]: 0,
      [FileType.CONFIG]: 0,
      [FileType.DOCS]: 0,
      [FileType.OTHER]: 0,
    };

    files.forEach((file) => {
      const type = this.classifyFile(file);
      stats[type]++;
    });

    return stats;
  }
}
