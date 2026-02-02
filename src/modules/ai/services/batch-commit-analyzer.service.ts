import { Injectable, Logger } from '@nestjs/common';
import { AIFallbackService } from './ai-fallback.service';
import { AICacheService } from './ai-cache.service';
import { CostTrackingService } from './cost-tracking.service';
import { CommitWithDiff, BatchCommitAnalysis, CommitAnalysisWithTasks } from '../../git/interfaces';
import { createBatchCommitAnalysisWithTasksPrompt } from '../templates/prompts';
import { ConfigService } from '@nestjs/config';

/**
 * Service for batch analyzing commits with detailed diff information
 * Uses a single AI prompt to analyze multiple commits efficiently
 */
@Injectable()
export class BatchCommitAnalyzerService {
  private readonly logger = new Logger(BatchCommitAnalyzerService.name);
  private readonly MAX_TOKENS_PER_BATCH = 100000; // ~100k tokens per batch
  private readonly ESTIMATED_CHARS_PER_TOKEN = 4; // Rough estimate

  constructor(
    private readonly aiFallback: AIFallbackService,
    private readonly cacheService: AICacheService,
    private readonly costTracking: CostTrackingService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Analyze multiple commits in a single AI call
   * Returns detailed task breakdown for each commit
   */
  async analyzeBatch(
    commits: CommitWithDiff[],
    projectContext?: string,
    lang: string = 'es',
  ): Promise<BatchCommitAnalysis> {
    const startTime = Date.now();

    this.logger.log(`Starting batch analysis of ${commits.length} commits with diffs`);

    // Check cache first
    const cacheKey = this.getCacheKey(commits);
    const cached = await this.cacheService.get<BatchCommitAnalysis>(cacheKey);

    if (cached) {
      this.logger.debug(`Cache hit for batch of ${commits.length} commits`);
      return { ...cached, fromCache: true };
    }

    try {
      // Generate single prompt for all commits
      const prompt = createBatchCommitAnalysisWithTasksPrompt(commits, projectContext, lang);

      // Estimate tokens
      const estimatedTokens = prompt.length / this.ESTIMATED_CHARS_PER_TOKEN;
      this.logger.debug(
        `Prompt size: ${prompt.length} chars (~${Math.round(estimatedTokens)} tokens)`,
      );

      if (estimatedTokens > this.MAX_TOKENS_PER_BATCH) {
        this.logger.warn(`Prompt exceeds token limit, may need chunking`);
      }

      // Count input tokens
      const inputTokens = await this.aiFallback.countTokens(prompt);

      // Get AI analysis
      this.logger.log(`Sending batch to AI for analysis...`);
      const result = await this.aiFallback.generateStructuredOutput<any>(prompt);

      // Count output tokens
      const outputTokens = await this.aiFallback.countTokens(JSON.stringify(result));

      // Track usage
      this.costTracking.trackUsage(this.aiFallback.name, inputTokens, outputTokens);

      // Parse and validate result
      const analysis = this.parseAnalysisResult(result, commits);

      // Cache the result
      await this.cacheService.set(cacheKey, analysis, 86400); // 24 hours

      this.logger.log(
        `Batch analysis complete: ${analysis.totalTasks} tasks identified, ${analysis.totalHours} hours estimated`,
      );

      return {
        ...analysis,
        processingTime: Date.now() - startTime,
        fromCache: false,
      };
    } catch (error) {
      this.logger.error(`Failed to analyze batch: ${error.message}`, error.stack);

      // Return fallback analysis
      return this.createFallbackAnalysis(commits, startTime);
    }
  }

  /**
   * Analyze commits with automatic chunking for large datasets
   * Splits commits into manageable batches to avoid token limits
   */
  async analyzeWithChunking(
    commits: CommitWithDiff[],
    projectContext?: string,
    lang: string = 'es',
  ): Promise<BatchCommitAnalysis> {
    this.logger.log(`Analyzing ${commits.length} commits with automatic chunking`);

    const chunks = this.createOptimalChunks(commits);
    this.logger.log(`Split into ${chunks.length} chunks`);

    const allResults: CommitAnalysisWithTasks[] = [];
    let totalTasks = 0;
    let totalHours = 0;
    let totalProcessingTime = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      this.logger.log(`Processing chunk ${i + 1}/${chunks.length} (${chunk.length} commits)`);

      const chunkResult = await this.analyzeBatch(chunk, projectContext, lang);

      allResults.push(...chunkResult.commits);
      totalTasks += chunkResult.totalTasks;
      totalHours += chunkResult.totalHours;
      totalProcessingTime += chunkResult.processingTime;

      // Small delay between chunks to respect rate limits
      if (i < chunks.length - 1) {
        await this.delay(2000); // 2 second delay
      }
    }

    return {
      commits: allResults,
      totalTasks,
      totalHours,
      aiModel: this.aiFallback.name,
      processingTime: totalProcessingTime,
      fromCache: false,
    };
  }

  /**
   * Create optimal chunks based on estimated token size
   */
  private createOptimalChunks(commits: CommitWithDiff[]): CommitWithDiff[][] {
    const chunks: CommitWithDiff[][] = [];
    let currentChunk: CommitWithDiff[] = [];
    let currentChunkSize = 0;

    const maxChunkSize = this.MAX_TOKENS_PER_BATCH * this.ESTIMATED_CHARS_PER_TOKEN * 0.7; // 70% to leave room for prompt

    for (const commit of commits) {
      // Estimate size of this commit
      const commitSize = this.estimateCommitSize(commit);

      // If adding this commit would exceed limit, start new chunk
      if (currentChunkSize + commitSize > maxChunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk);
        currentChunk = [];
        currentChunkSize = 0;
      }

      currentChunk.push(commit);
      currentChunkSize += commitSize;
    }

    // Add remaining chunk
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }

    // Ensure no chunk is too small (merge very small chunks)
    return this.mergeSmallChunks(chunks);
  }

  /**
   * Estimate size in characters for a commit including diffs
   */
  private estimateCommitSize(commit: CommitWithDiff): number {
    let size = 0;

    // Base commit info
    size += commit.message.length;
    size += commit.author.length;
    size += 100; // Other metadata

    // Diffs
    for (const diff of commit.diffs || []) {
      size += diff.path.length;
      size += diff.diff.length;
      size += 50; // Metadata
    }

    return size;
  }

  /**
   * Merge chunks that are too small
   */
  private mergeSmallChunks(chunks: CommitWithDiff[][]): CommitWithDiff[][] {
    const minChunkSize = 3; // Minimum 3 commits per chunk
    const merged: CommitWithDiff[][] = [];

    for (const chunk of chunks) {
      if (chunk.length < minChunkSize && merged.length > 0) {
        // Merge with previous chunk
        merged[merged.length - 1].push(...chunk);
      } else {
        merged.push(chunk);
      }
    }

    return merged;
  }

  /**
   * Parse AI result and validate structure
   */
  private parseAnalysisResult(result: any, commits: CommitWithDiff[]): BatchCommitAnalysis {
    const commitAnalyses: CommitAnalysisWithTasks[] = [];
    let totalTasks = 0;
    let totalHours = 0;

    // Handle both array and object responses
    const commitsData = Array.isArray(result) ? result : result.commits || [];

    for (const commitData of commitsData) {
      const tasks = (commitData.tasks || []).map((task: any) => ({
        description: task.description || 'Tarea sin descripción',
        files: Array.isArray(task.files) ? task.files : [],
        category: task.category || 'implementation',
        estimatedHours: this.validateHours(task.estimatedHours || task.hours),
        technicalDetails: task.technicalDetails || task.details || '',
        codeContext: task.codeContext,
      }));

      const hours = tasks.reduce((sum: number, t: any) => sum + t.estimatedHours, 0);

      commitAnalyses.push({
        commitHash: commitData.commitHash || commitData.hash || '',
        overallDescription: commitData.overallDescription || commitData.description || '',
        tasks,
        totalHours: hours,
        activityType: commitData.activityType || 'Feature',
        confidence: commitData.confidence || 'medium',
        tags: Array.isArray(commitData.tags) ? commitData.tags : [],
      });

      totalTasks += tasks.length;
      totalHours += hours;
    }

    // If AI didn't return all commits, fill with fallbacks
    if (commitAnalyses.length < commits.length) {
      this.logger.warn(
        `AI returned ${commitAnalyses.length} analyses for ${commits.length} commits, filling with fallbacks`,
      );

      for (let i = commitAnalyses.length; i < commits.length; i++) {
        commitAnalyses.push(this.createFallbackCommitAnalysis(commits[i]));
      }
    }

    return {
      commits: commitAnalyses,
      totalTasks,
      totalHours,
      aiModel: this.aiFallback.name,
      processingTime: 0,
      fromCache: false,
    };
  }

  /**
   * Create fallback analysis when AI fails
   */
  private createFallbackAnalysis(
    commits: CommitWithDiff[],
    startTime: number,
  ): BatchCommitAnalysis {
    const commitAnalyses = commits.map((commit) => this.createFallbackCommitAnalysis(commit));

    const totalTasks = commitAnalyses.reduce((sum, c) => sum + c.tasks.length, 0);
    const totalHours = commitAnalyses.reduce((sum, c) => sum + c.totalHours, 0);

    return {
      commits: commitAnalyses,
      totalTasks,
      totalHours,
      aiModel: 'fallback',
      processingTime: Date.now() - startTime,
      fromCache: false,
    };
  }

  /**
   * Create fallback analysis for a single commit
   */
  private createFallbackCommitAnalysis(commit: CommitWithDiff): CommitAnalysisWithTasks {
    const estimatedHours = this.estimateHoursFromCommit(commit);

    return {
      commitHash: commit.hash,
      overallDescription: commit.message.split('\n')[0] || 'Cambios en el código',
      tasks: [
        {
          description: commit.message || 'Modificaciones realizadas',
          files: commit.diffs.map((d) => d.path),
          category: 'implementation',
          estimatedHours,
          technicalDetails: `Modificados ${commit.filesChanged} archivos (+${commit.linesAdded} -${commit.linesDeleted})`,
        },
      ],
      totalHours: estimatedHours,
      activityType: 'Feature',
      confidence: 'low',
      tags: [],
    };
  }

  /**
   * Estimate hours from commit stats
   */
  private estimateHoursFromCommit(commit: CommitWithDiff): number {
    const totalChanges = commit.linesAdded + commit.linesDeleted;
    const files = commit.filesChanged;

    // Simple heuristic
    if (totalChanges < 10 && files === 1) return 0.5;
    if (totalChanges < 50 && files <= 3) return 1;
    if (totalChanges < 200 && files <= 5) return 2;
    if (totalChanges < 500) return 3;
    return 4;
  }

  /**
   * Validate and normalize hours
   */
  private validateHours(hours: any): number {
    const parsed = parseFloat(hours);
    if (isNaN(parsed) || parsed < 0) return 1;
    if (parsed > 16) return 16; // Max 16 hours per task
    return Math.round(parsed * 2) / 2; // Round to nearest 0.5
  }

  /**
   * Generate cache key for batch
   */
  private getCacheKey(commits: CommitWithDiff[]): string {
    const hashes = commits.map((c) => c.hash.substring(0, 7)).join('-');
    return `batch-analysis:${hashes}`;
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
