import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';

/**
 * Complexity metrics for a code change
 */
export interface ComplexityMetrics {
  cyclomaticComplexity: number;
  cognitiveComplexity: number;
  nestingDepth: number;
  branchCount: number;
  loopCount: number;
  functionCount: number;
  complexityScore: number; // Composite score
}

/**
 * File complexity analysis
 */
export interface FileComplexity {
  path: string;
  language: string;
  metrics: ComplexityMetrics;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Service for analyzing code complexity in commit changes
 * Provides cyclomatic and cognitive complexity metrics
 */
@Injectable()
export class ComplexityAnalyzer {
  // Complexity thresholds
  private readonly LOW_COMPLEXITY = 10;
  private readonly MEDIUM_COMPLEXITY = 20;
  private readonly HIGH_COMPLEXITY = 40;

  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(ComplexityAnalyzer.name);
  }

  /**
   * Analyze complexity of code changes in a file
   * @param filePath Path to the file
   * @param content File content (diff or full content)
   * @returns Complexity metrics
   */
  analyzeFileComplexity(filePath: string, content: string): FileComplexity {
    const language = this.detectLanguage(filePath);
    const metrics = this.computeComplexityMetrics(content, language);
    const riskLevel = this.determineRiskLevel(metrics.complexityScore);

    this.logger.debug(
      `Analyzed complexity for ${filePath}: ${metrics.complexityScore} (${riskLevel})`,
    );

    return {
      path: filePath,
      language,
      metrics,
      riskLevel,
    };
  }

  /**
   * Analyze complexity for multiple files
   */
  analyzeMultipleFiles(files: Array<{ path: string; content: string }>): FileComplexity[] {
    return files.map(file => this.analyzeFileComplexity(file.path, file.content));
  }

  /**
   * Compute complexity metrics from code content
   */
  private computeComplexityMetrics(
    content: string,
    language: string,
  ): ComplexityMetrics {
    // Estimate cyclomatic complexity based on control flow keywords
    const cyclomaticComplexity = this.estimateCyclomaticComplexity(content, language);

    // Estimate cognitive complexity (accounts for nesting)
    const cognitiveComplexity = this.estimateCognitiveComplexity(content, language);

    // Count nesting depth
    const nestingDepth = this.estimateNestingDepth(content);

    // Count branches (if/else, switch/case, ternary)
    const branchCount = this.countBranches(content, language);

    // Count loops (for, while, do-while, forEach)
    const loopCount = this.countLoops(content, language);

    // Count functions/methods
    const functionCount = this.countFunctions(content, language);

    // Compute composite score
    const complexityScore = this.computeComplexityScore({
      cyclomaticComplexity,
      cognitiveComplexity,
      nestingDepth,
      branchCount,
      loopCount,
      functionCount,
    });

    return {
      cyclomaticComplexity,
      cognitiveComplexity,
      nestingDepth,
      branchCount,
      loopCount,
      functionCount,
      complexityScore,
    };
  }

  /**
   * Estimate cyclomatic complexity
   * Counts decision points in code
   */
  private estimateCyclomaticComplexity(content: string, language: string): number {
    let complexity = 1; // Base complexity

    const decisionKeywords = this.getDecisionKeywords(language);

    for (const keyword of decisionKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'g');
      const matches = content.match(regex);
      complexity += matches ? matches.length : 0;
    }

    return complexity;
  }

  /**
   * Estimate cognitive complexity
   * Similar to cyclomatic but accounts for nesting
   */
  private estimateCognitiveComplexity(content: string, language: string): number {
    const lines = content.split('\n');
    let complexity = 0;
    let nestingLevel = 0;

    const nestingIncreasers = ['if', 'for', 'while', 'switch', 'catch', 'function'];
    const logicalOperators = ['&&', '||'];

    for (const line of lines) {
      const trimmed = line.trim();

      // Count nesting increasers
      for (const keyword of nestingIncreasers) {
        if (trimmed.includes(keyword)) {
          complexity += (nestingLevel + 1);
          nestingLevel++;
        }
      }

      // Count logical operators (but only once per sequence)
      for (const operator of logicalOperators) {
        if (trimmed.includes(operator)) {
          complexity += 1;
        }
      }

      // Decrease nesting on closing braces
      if (trimmed === '}') {
        nestingLevel = Math.max(0, nestingLevel - 1);
      }
    }

    return complexity;
  }

  /**
   * Estimate maximum nesting depth
   */
  private estimateNestingDepth(content: string): number {
    let maxDepth = 0;
    let currentDepth = 0;

    for (const char of content) {
      if (char === '{') {
        currentDepth++;
        maxDepth = Math.max(maxDepth, currentDepth);
      } else if (char === '}') {
        currentDepth = Math.max(0, currentDepth - 1);
      }
    }

    return maxDepth;
  }

  /**
   * Count branching structures
   */
  private countBranches(content: string, language: string): number {
    const branchKeywords = ['if', 'else', 'switch', 'case'];
    let count = 0;

    for (const keyword of branchKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'g');
      const matches = content.match(regex);
      count += matches ? matches.length : 0;
    }

    // Count ternary operators separately (escaped)
    const ternaryCount = (content.match(/\?/g) || []).length;
    count += ternaryCount;

    return count;
  }

  /**
   * Count loop structures
   */
  private countLoops(content: string, language: string): number {
    const loopKeywords = ['for', 'while', 'do', 'forEach', 'map', 'filter', 'reduce'];
    let count = 0;

    for (const keyword of loopKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'g');
      const matches = content.match(regex);
      count += matches ? matches.length : 0;
    }

    return count;
  }

  /**
   * Count functions/methods
   */
  private countFunctions(content: string, language: string): number {
    let count = 0;

    // Different patterns for different languages
    if (language === 'typescript' || language === 'javascript') {
      // Function declarations and arrow functions
      const patterns = [
        /\bfunction\s+\w+/g,
        /\w+\s*=\s*\([^)]*\)\s*=>/g,
        /\basync\s+function/g,
      ];

      for (const pattern of patterns) {
        const matches = content.match(pattern);
        count += matches ? matches.length : 0;
      }
    } else if (language === 'python') {
      const pattern = /\bdef\s+\w+/g;
      const matches = content.match(pattern);
      count += matches ? matches.length : 0;
    } else if (language === 'java' || language === 'csharp') {
      const pattern = /(public|private|protected)?\s*(static)?\s*\w+\s+\w+\s*\([^)]*\)/g;
      const matches = content.match(pattern);
      count += matches ? matches.length : 0;
    }

    return count;
  }

  /**
   * Compute composite complexity score
   */
  private computeComplexityScore(metrics: Partial<ComplexityMetrics>): number {
    const weights = {
      cyclomatic: 2.0,
      cognitive: 1.5,
      nesting: 3.0,
      branch: 1.0,
      loop: 1.0,
      function: 0.5,
    };

    return (
      (metrics.cyclomaticComplexity || 0) * weights.cyclomatic +
      (metrics.cognitiveComplexity || 0) * weights.cognitive +
      (metrics.nestingDepth || 0) * weights.nesting +
      (metrics.branchCount || 0) * weights.branch +
      (metrics.loopCount || 0) * weights.loop +
      (metrics.functionCount || 0) * weights.function
    );
  }

  /**
   * Determine risk level based on complexity score
   */
  private determineRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
    if (score < this.LOW_COMPLEXITY) return 'low';
    if (score < this.MEDIUM_COMPLEXITY) return 'medium';
    if (score < this.HIGH_COMPLEXITY) return 'high';
    return 'critical';
  }

  /**
   * Get decision keywords for language
   */
  private getDecisionKeywords(language: string): string[] {
    const common = ['if', 'else', 'switch', 'case', 'for', 'while', 'catch'];

    if (language === 'typescript' || language === 'javascript') {
      return [...common, 'forEach', 'map', 'filter', 'reduce'];
    }

    return common;
  }

  /**
   * Detect programming language from file path
   */
  private detectLanguage(filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase();

    const languageMap: { [key: string]: string } = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      py: 'python',
      java: 'java',
      cs: 'csharp',
      cpp: 'cpp',
      c: 'c',
      go: 'go',
      rb: 'ruby',
      php: 'php',
    };

    return languageMap[ext || ''] || 'unknown';
  }

  /**
   * Get complexity summary for reporting
   */
  getComplexitySummary(files: FileComplexity[]): {
    totalFiles: number;
    avgComplexity: number;
    highRiskFiles: FileComplexity[];
    complexityDistribution: Map<string, number>;
  } {
    const totalFiles = files.length;
    const avgComplexity =
      files.reduce((sum, f) => sum + f.metrics.complexityScore, 0) / totalFiles;

    const highRiskFiles = files.filter(
      f => f.riskLevel === 'high' || f.riskLevel === 'critical',
    );

    const complexityDistribution = new Map<string, number>();
    for (const file of files) {
      const count = complexityDistribution.get(file.riskLevel) || 0;
      complexityDistribution.set(file.riskLevel, count + 1);
    }

    return {
      totalFiles,
      avgComplexity,
      highRiskFiles,
      complexityDistribution,
    };
  }
}
