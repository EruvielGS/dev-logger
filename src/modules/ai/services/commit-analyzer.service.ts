import { Injectable, Logger } from '@nestjs/common';
import { GeminiService } from './gemini.service';
import { AICacheService } from './ai-cache.service';
import { CostTrackingService } from './cost-tracking.service';
import { GitCommitInfo } from '../../git/services/local-git.service';
import { CommitAnalysis, ActivityType, ConfidenceLevel } from '../interfaces';
import { createCommitAnalysisPrompt, createBatchCommitAnalysisPrompt } from '../templates/prompts';
import { ConfigService } from '@nestjs/config';

/**
 * Service for analyzing commits with AI
 */
@Injectable()
export class CommitAnalyzerService {
  private readonly logger = new Logger(CommitAnalyzerService.name);

  constructor(
    private readonly geminiService: GeminiService,
    private readonly cacheService: AICacheService,
    private readonly costTracking: CostTrackingService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Analyze a single commit
   */
  async analyzeCommit(
    commit: GitCommitInfo,
    projectContext?: string,
  ): Promise<CommitAnalysis> {
    const startTime = Date.now();
    
    // Check cache first
    const cacheKey = this.getCacheKey(commit);
    const cached = await this.cacheService.get<CommitAnalysis>(cacheKey);
    
    if (cached) {
      this.logger.debug(`Cache hit for commit ${commit.hash.substring(0, 7)}`);
      return cached;
    }

    this.logger.log(`Analyzing commit ${commit.hash.substring(0, 7)}: ${commit.message.substring(0, 50)}...`);

    try {
      // Generate prompt
      const prompt = createCommitAnalysisPrompt(commit, projectContext);
      
      // Count tokens for cost tracking
      const inputTokens = await this.geminiService.countTokens(prompt);

      // Get AI analysis
      const result = await this.geminiService.generateStructuredOutput<any>(prompt);
      
      // Count output tokens
      const outputTokens = await this.geminiService.countTokens(JSON.stringify(result));
      
      // Track usage
      this.costTracking.trackUsage(
        this.geminiService.getModelName(),
        inputTokens,
        outputTokens,
      );

      // Build analysis object
      const analysis: CommitAnalysis = {
        activityDescription: result.activityDescription || 'Code changes',
        activityType: this.parseActivityType(result.activityType),
        notes: result.notes || '',
        estimatedHours: this.validateHours(result.estimatedHours),
        confidence: this.parseConfidence(result.confidence),
        tags: Array.isArray(result.tags) ? result.tags : [],
        metadata: {
          filesAnalyzed: commit.filesChanged,
          linesChanged: commit.linesAdded + commit.linesDeleted,
          aiModel: this.geminiService.getModelName(),
          processingTime: Date.now() - startTime,
        },
      };

      // Cache the result
      await this.cacheService.set(cacheKey, analysis);

      this.logger.log(`Analysis complete: ${analysis.activityType} (${analysis.confidence})`);
      return analysis;
    } catch (error) {
      this.logger.error(`Failed to analyze commit: ${error.message}`, error.stack);
      
      // Return fallback analysis
      return this.createFallbackAnalysis(commit, startTime);
    }
  }

  /**
   * Analyze multiple commits in batch
   */
  async batchAnalyze(
    commits: GitCommitInfo[],
    projectContext?: string,
  ): Promise<CommitAnalysis[]> {
    this.logger.log(`Batch analyzing ${commits.length} commits`);

    // Analyze in parallel with concurrency limit
    const batchSize = 5;
    const results: CommitAnalysis[] = [];

    for (let i = 0; i < commits.length; i += batchSize) {
      const batch = commits.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(commit => this.analyzeCommit(commit, projectContext)),
      );
      results.push(...batchResults);
      
      // Small delay to respect rate limits
      if (i + batchSize < commits.length) {
        await this.delay(1000);
      }
    }

    return results;
  }

  /**
   * Get cache key for commit
   */
  private getCacheKey(commit: GitCommitInfo): string {
    return `commit-analysis:${commit.hash}`;
  }

  /**
   * Parse activity type from string
   */
  private parseActivityType(type: string): ActivityType {
    const typeMap: Record<string, ActivityType> = {
      'backend': ActivityType.BACKEND,
      'frontend': ActivityType.FRONTEND,
      'devops': ActivityType.DEVOPS,
      'testing': ActivityType.TESTING,
      'documentation': ActivityType.DOCUMENTATION,
      'refactoring': ActivityType.REFACTORING,
      'bugfix': ActivityType.BUGFIX,
      'feature': ActivityType.FEATURE,
      'research': ActivityType.RESEARCH,
    };

    const normalized = (type || '').toLowerCase();
    return typeMap[normalized] || ActivityType.FEATURE;
  }

  /**
   * Parse confidence level
   */
  private parseConfidence(confidence: string): ConfidenceLevel {
    const normalized = (confidence || '').toLowerCase();
    
    if (normalized === 'high') return ConfidenceLevel.HIGH;
    if (normalized === 'low') return ConfidenceLevel.LOW;
    return ConfidenceLevel.MEDIUM;
  }

  /**
   * Validate estimated hours
   */
  private validateHours(hours: any): number {
    const num = parseFloat(hours);
    if (isNaN(num) || num < 0) return 1.0;
    if (num > 16) return 8.0; // Cap at 8 hours per activity
    return Math.round(num * 2) / 2; // Round to nearest 0.5
  }

  /**
   * Create fallback analysis when AI fails
   */
  private createFallbackAnalysis(commit: GitCommitInfo, startTime: number): CommitAnalysis {
    // Simple rule-based fallback - count files by type
    const fileTypeCounts = new Map<string, number>();
    commit.files.forEach(f => {
      const fileType = (f as any).type || 'UNKNOWN';
      const count = fileTypeCounts.get(fileType) || 0;
      fileTypeCounts.set(fileType, count + 1);
    });

    // Get dominant file type
    let dominantType = 'UNKNOWN';
    let maxCount = 0;
    fileTypeCounts.forEach((count, type) => {
      if (count > maxCount) {
        maxCount = count;
        dominantType = type;
      }
    });
    
    // Map to activity type (exclude TEST unless it's the only type)
    let activityType = ActivityType.FEATURE;
    const hasNonTest = Array.from(fileTypeCounts.keys()).some(t => t !== 'TEST' && t !== 'DOCS');
    
    if (dominantType === 'BACKEND' || (!hasNonTest && dominantType === 'TEST' && fileTypeCounts.get('BACKEND'))) {
      activityType = ActivityType.BACKEND;
    } else if (dominantType === 'FRONTEND') {
      activityType = ActivityType.FRONTEND;
    } else if (dominantType === 'DOCS') {
      activityType = ActivityType.DOCUMENTATION;
    } else if (dominantType === 'CONFIG') {
      activityType = ActivityType.DEVOPS;
    } else if (dominantType === 'TEST' && !hasNonTest) {
      activityType = ActivityType.TESTING;
    }

    // Estimate hours based on lines changed
    const linesChanged = commit.linesAdded + commit.linesDeleted;
    let hours = 1.0;
    if (linesChanged > 500) hours = 4.0;
    else if (linesChanged > 200) hours = 2.5;
    else if (linesChanged > 50) hours = 1.5;

    return {
      activityDescription: commit.message.split('\n')[0] || 'Code changes',
      activityType,
      notes: `Automated analysis (AI unavailable). Modified ${commit.filesChanged} files.`,
      estimatedHours: hours,
      confidence: ConfidenceLevel.LOW,
      tags: [],
      metadata: {
        filesAnalyzed: commit.filesChanged,
        linesChanged,
        aiModel: 'fallback',
        processingTime: Date.now() - startTime,
      },
    };
  }

  /**
   * Delay utility
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
