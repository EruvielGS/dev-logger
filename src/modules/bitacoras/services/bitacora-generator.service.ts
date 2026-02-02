import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { BitacoraService } from './bitacora.service';
import { GitService } from '../../git/git.service';
import { AIFallbackService } from '../../ai/services/ai-fallback.service';
import { ActivityClassifierService } from '../../ai/services/activity-classifier.service';
import { CommitAnalyzerService } from '../../ai/services/commit-analyzer.service';
import { BatchCommitAnalyzerService } from '../../ai/services/batch-commit-analyzer.service';
import { ActivityGeneratorService } from '../../ai/services/activity-generator.service';
import { AICacheService } from '../../ai/services/ai-cache.service';
import { ProjectsService } from '../../projects/projects.service';
import { DevelopersService } from '../../developers/developers.service';
import { GenerateBitacoraDto, CreateActivityDto } from '../dto';
import { BitacoraActivity } from '../entities/bitacora-activity.entity';
import { Activity, ActivityType, ConfidenceLevel } from '../../ai/interfaces';
import { GitCommitInfo } from '../../git/services/local-git.service';
import { CommitWithDiff } from '../../git/interfaces';

/**
 * Service for generating bitacora activities from Git commits using AI
 */
@Injectable()
export class BitacoraGeneratorService {
  private readonly logger = new Logger(BitacoraGeneratorService.name);

  constructor(
    private readonly bitacoraService: BitacoraService,
    private readonly gitService: GitService,
    private readonly aiFallback: AIFallbackService,
    private readonly activityClassifier: ActivityClassifierService,
    private readonly commitAnalyzer: CommitAnalyzerService,
    private readonly batchCommitAnalyzer: BatchCommitAnalyzerService,
    private readonly activityGenerator: ActivityGeneratorService,
    private readonly cacheService: AICacheService,
    private readonly projectsService: ProjectsService,
    private readonly developersService: DevelopersService,
  ) {}

  /**
   * Generate bitacora activities from Git commits
   */
  async generate(dto: GenerateBitacoraDto): Promise<BitacoraActivity[]> {
    this.logger.log(
      `Generating bitacora for developer ${dto.developerId}, project ${dto.projectId}`,
    );
    this.logger.log(`Date range: ${dto.startDate.toISOString()} to ${dto.endDate.toISOString()}`);

    // Leer idioma del DTO, .env o default
    const lang = dto.lang ?? process.env.BITACORA_LANG ?? 'es';
    this.logger.log(`Bitacora language: ${lang}`);

    // 1. Validate and get project + developer
    const project = await this.projectsService.findOne(dto.projectId);
    if (!project) {
      throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
    }

    const developer = await this.developersService.findOne(dto.developerId);
    if (!developer) {
      throw new NotFoundException(`Developer with ID ${dto.developerId} not found`);
    }

    // 2. CHECK IF ACTIVITIES ALREADY EXIST FOR THIS PERIOD
    const existingCheck = await this.bitacoraService.existsForPeriod(
      dto.developerId,
      dto.projectId,
      dto.startDate,
      dto.endDate,
    );

    if (existingCheck.exists) {
      this.logger.warn(
        `⚠️  Activities already exist for this period (${existingCheck.count} activities found)`,
      );
      
      // Throw a special error that the controller can catch
      const error: any = new Error('BITACORA_ALREADY_EXISTS');
      error.statusCode = 409;
      error.existingActivitiesCount = existingCheck.count;
      error.developer = { id: developer.id, name: developer.name };
      error.project = { id: project.id, name: project.name };
      error.period = {
        startDate: dto.startDate.toISOString(),
        endDate: dto.endDate.toISOString(),
      };
      throw error;
    }

    // 3. Generate activities using the shared generation logic
    return await this.performGeneration(dto, project, developer);
  }

  /**
   * NEW: Generate activities using ENHANCED AI with detailed diffs
   * This extracts multiple tasks per commit by analyzing line-by-line changes
   */
  private async generateWithEnhancedAI(
    project: any,
    commits: GitCommitInfo[],
    startDate: Date,
    endDate: Date,
    lang: string,
  ): Promise<Activity[]> {
    this.logger.log(
      `Fetching ${commits.length} commits with detailed diffs for enhanced AI analysis`,
    );

    try {
      // Get commit hashes
      const commitHashes = commits.map((c) => c.hash);

      // Fetch commits with full diffs from Git API
      let commitsWithDiffs: CommitWithDiff[];

      if (project.type && project.type !== 'local') {
        // Use remote API to get diffs (no cloning needed!)
        commitsWithDiffs = await this.gitService.getCommitsWithDiffs(
          project.id,
          startDate,
          endDate,
        );

        // Filter by our commit hashes
        commitsWithDiffs = commitsWithDiffs.filter((c) => commitHashes.includes(c.hash));
      } else {
        // For local repos, convert to CommitWithDiff without actual diffs
        this.logger.warn('Local repositories do not support diff extraction yet');
        commitsWithDiffs = commits.map((c) => ({
          ...c,
          diffs: [],
          diffSize: 0,
          diffTruncated: false,
        }));
      }

      this.logger.log(`Fetched ${commitsWithDiffs.length} commits with diffs`);

      // Use batch analyzer with automatic chunking for large datasets
      const batchAnalysis = await this.batchCommitAnalyzer.analyzeWithChunking(
        commitsWithDiffs,
        project.aiContext || project.name,
        lang,
      );

      this.logger.log(
        `Enhanced AI extracted ${batchAnalysis.totalTasks} individual tasks ` +
          `from ${commitsWithDiffs.length} commits (${batchAnalysis.totalHours} total hours)`,
      );

      // Convert batch analysis to Activity format
      const activities: Activity[] = [];

      for (const commitAnalysis of batchAnalysis.commits) {
        for (const task of commitAnalysis.tasks) {
          activities.push({
            date: commits.find((c) => c.hash === commitAnalysis.commitHash)?.date || new Date(),
            type: this.mapCategoryToActivityType(task.category),
            description: task.description,
            notes: task.technicalDetails,
            hours: task.estimatedHours,
            commits: [commitAnalysis.commitHash],
            confidence: commitAnalysis.confidence as ConfidenceLevel,
            aiGenerated: true,
            aiModel: batchAnalysis.aiModel,
            tags: commitAnalysis.tags,
          });
        }
      }

      return activities;
    } catch (error) {
      this.logger.error(`Enhanced AI generation failed: ${error.message}`, error.stack);
      this.logger.warn('Falling back to simple AI analysis');
      return this.generateWithAI(commits, project.name, lang);
    }
  }

  /**
   * Map task category to ActivityType
   */
  private mapCategoryToActivityType(category: string): ActivityType {
    const mapping: Record<string, ActivityType> = {
      implementation: ActivityType.FEATURE,
      refactor: ActivityType.REFACTORING,
      fix: ActivityType.BUGFIX,
      test: ActivityType.TESTING,
      documentation: ActivityType.DOCUMENTATION,
      configuration: ActivityType.DEVOPS,
    };

    return mapping[category] || ActivityType.FEATURE;
  }

  /**
   * Generate activities using AI (legacy method, kept for fallback)
   */
  private async generateWithAI(
    commits: GitCommitInfo[],
    projectContext: string,
    lang: string,
  ): Promise<Activity[]> {
    this.logger.log(`Analyzing ${commits.length} commits with AI`);

    try {
      // Analyze each commit with AI
      const analyses = await (this.commitAnalyzer as any).batchAnalyze(
        commits,
        projectContext,
        lang,
      );

      // Generate grouped activities
      const activities = await this.activityGenerator.generateActivities(commits, analyses);

      this.logger.log(
        `AI generated ${activities.length} activities from ${commits.length} commits`,
      );
      return activities;
    } catch (error) {
      this.logger.error(`AI generation failed: ${error.message}`, error.stack);
      this.logger.warn('Falling back to rule-based generation');
      return this.generateFallbackActivities(commits);
    }
  }

  /**
   * Generate activities using simple rules (fallback when AI is unavailable)
   */
  private generateFallbackActivities(commits: GitCommitInfo[]): Activity[] {
    this.logger.log('Generating activities using fallback rules');

    // Group commits by date and dominant file type
    const groups = this.groupCommitsByDateAndType(commits);

    const activities: Activity[] = [];

    for (const group of groups) {
      const activity: Activity = {
        date: group.date,
        type: group.type,
        description: this.generateFallbackDescription(group),
        notes: `Based on ${group.commits.length} commits. ${group.commits.map((c) => c.hash.substring(0, 7)).join(', ')}`,
        hours: this.estimateHours(group.commits),
        commits: group.commits.map((c) => c.hash),
        confidence: ConfidenceLevel.LOW,
        aiGenerated: false,
        aiModel: 'fallback',
        tags: this.extractTags(group.commits),
      };

      activities.push(activity);
    }

    return activities;
  }

  /**
   * Filter commits by developer identities (email and name)
   */
  private filterCommitsByDeveloper(commits: any[], developer: any): any[] {
    // Get all emails and names from developer's git identities
    const identities = developer.gitIdentities || [];
    const emails = identities.map((i: any) => i.email?.toLowerCase()).filter(Boolean);
    const names = identities.map((i: any) => i.name?.toLowerCase()).filter(Boolean);

    // Also include developer's own email
    if (developer.email) {
      emails.push(developer.email.toLowerCase());
    }

    this.logger.debug(`Filtering commits for developer: ${developer.name}`);
    this.logger.debug(`Matching emails: ${emails.join(', ')}`);
    this.logger.debug(`Matching names: ${names.join(', ')}`);

    return commits.filter((commit) => {
      const commitEmail = (commit.authorEmail || '').toLowerCase();
      const commitAuthor = (commit.authorName || '').toLowerCase();

      const matchEmail = emails.includes(commitEmail);
      const matchName = names.includes(commitAuthor);

      return matchEmail || matchName;
    });
  }

  /**
   * Map database Commit entity to GitCommitInfo
   */
  private mapCommitToGitCommitInfo(commit: any): GitCommitInfo {
    return {
      hash: commit.hash,
      message: commit.message,
      author: commit.authorName,
      email: commit.authorEmail,
      date: new Date(commit.date),
      filesChanged: commit.filesChanged,
      linesAdded: commit.linesAdded,
      linesDeleted: commit.linesDeleted,
      files: commit.files || [],
    };
  }

  /**
   * Group commits by date and dominant file type
   */
  private groupCommitsByDateAndType(commits: GitCommitInfo[]): CommitGroup[] {
    const groups = new Map<string, CommitGroup>();

    for (const commit of commits) {
      const date = new Date(commit.date);
      const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD

      // Determine dominant file type
      const fileTypeCounts = new Map<string, number>();
      commit.files.forEach((f: any) => {
        const type = f.type || 'UNKNOWN';
        fileTypeCounts.set(type, (fileTypeCounts.get(type) || 0) + 1);
      });

      let dominantType = 'UNKNOWN';
      let maxCount = 0;
      fileTypeCounts.forEach((count, type) => {
        if (count > maxCount) {
          maxCount = count;
          dominantType = type;
        }
      });

      const activityType = this.mapFileTypeToActivityType(dominantType);
      const groupKey = `${dateKey}-${activityType}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          date,
          type: activityType,
          commits: [],
        });
      }

      groups.get(groupKey)!.commits.push(commit);
    }

    return Array.from(groups.values());
  }

  /**
   * Map file type to activity type
   */
  private mapFileTypeToActivityType(fileType: string): ActivityType {
    const typeMap: Record<string, ActivityType> = {
      BACKEND: ActivityType.BACKEND,
      FRONTEND: ActivityType.FRONTEND,
      TEST: ActivityType.TESTING,
      DOCS: ActivityType.DOCUMENTATION,
      CONFIG: ActivityType.DEVOPS,
    };

    return typeMap[fileType] || ActivityType.FEATURE;
  }

  /**
   * Generate fallback description
   */
  private generateFallbackDescription(group: CommitGroup): string {
    const typeLabel = group.type.toLowerCase();
    const fileCount = new Set(group.commits.flatMap((c) => c.files.map((f: any) => f.file))).size;

    // Use first commit message as base
    const firstMessage = group.commits[0].message.split('\n')[0];

    if (group.commits.length === 1) {
      return firstMessage || `${typeLabel} work`;
    }

    return `${typeLabel} development involving ${fileCount} files`;
  }

  /**
   * Estimate hours based on commit stats
   */
  private estimateHours(commits: GitCommitInfo[]): number {
    const totalLines = commits.reduce((sum, c) => sum + c.linesAdded + c.linesDeleted, 0);

    let hours = 1.0;
    if (totalLines > 1000) hours = 6.0;
    else if (totalLines > 500) hours = 4.0;
    else if (totalLines > 200) hours = 2.5;
    else if (totalLines > 50) hours = 1.5;

    return Math.round(hours * 2) / 2; // Round to nearest 0.5
  }

  /**
   * Extract tags from commits
   */
  private extractTags(commits: GitCommitInfo[]): string[] {
    const tags = new Set<string>();

    commits.forEach((commit) => {
      // Extract from commit message
      const message = commit.message.toLowerCase();

      if (message.includes('fix') || message.includes('bug')) tags.add('bugfix');
      if (message.includes('feat') || message.includes('feature')) tags.add('feature');
      if (message.includes('refactor')) tags.add('refactoring');
      if (message.includes('test')) tags.add('testing');
      if (message.includes('docs')) tags.add('documentation');
      if (message.includes('style') || message.includes('css')) tags.add('styling');
      if (message.includes('perf') || message.includes('performance')) tags.add('performance');
    });

    return Array.from(tags);
  }

  /**
   * Map Activity to CreateActivityDto
   */
  private mapActivityToDto(
    activity: Activity,
    developerId: string,
    projectId: string,
  ): CreateActivityDto {
    return {
      developerId,
      projectId,
      date: activity.date,
      type: activity.type,
      description: activity.description,
      notes: activity.notes,
      hours: activity.hours,
      commits: activity.commits,
      tags: activity.tags,
    };
  }

  /**
   * Regenerate bitacora activities by deleting existing ones and creating new ones
   */
  async regenerate(dto: GenerateBitacoraDto): Promise<{ activities: BitacoraActivity[]; deletedCount: number }> {
    this.logger.log(
      `🔄 Regenerating bitacora for developer ${dto.developerId}, project ${dto.projectId}`,
    );
    this.logger.log(`Date range: ${dto.startDate.toISOString()} to ${dto.endDate.toISOString()}`);

    // 1. Validate and get project + developer
    const project = await this.projectsService.findOne(dto.projectId);
    if (!project) {
      throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
    }

    const developer = await this.developersService.findOne(dto.developerId);
    if (!developer) {
      throw new NotFoundException(`Developer with ID ${dto.developerId} not found`);
    }

    // 2. Delete existing activities for this period
    const deletedCount = await this.bitacoraService.deleteByPeriod(
      dto.developerId,
      dto.projectId,
      dto.startDate,
      dto.endDate,
    );

    this.logger.log(`🗑️  Deleted ${deletedCount} existing activities for regeneration`);

    // 3. Generate new activities using the standard generate flow (without duplicate check)
    try {
      const activities = await this.performGeneration(dto, project, developer);
      return { activities, deletedCount };
    } catch (error) {
      this.logger.error(`Failed to regenerate bitacora: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Core generation logic (shared between generate and regenerate)
   */
  /**
   * Core generation logic (shared between generate and regenerate)
   */
  private async performGeneration(
    dto: GenerateBitacoraDto,
    project: any,
    developer: any,
  ): Promise<BitacoraActivity[]> {
    const lang = dto.lang ?? process.env.BITACORA_LANG ?? 'es';

    // First analyze repository to ensure commits are in database
    await this.gitService.analyzeRepository(project.id, dto.startDate, dto.endDate);

    // Get commits from database for this project
    const projectCommits = await this.gitService.findByProject(project.id);

    // Filter by date range
    const allCommits = projectCommits.filter((commit) => {
      const commitDate = new Date(commit.date);
      return commitDate >= dto.startDate && commitDate <= dto.endDate;
    });

    if (allCommits.length === 0) {
      this.logger.warn('⚠️  No commits found for this period');
      return [];
    }

    // Filter commits by developer's identities
    const developerCommits = this.filterCommitsByDeveloper(allCommits, developer);

    if (developerCommits.length === 0) {
      this.logger.warn('⚠️  No commits found for this developer');
      return [];
    }

    this.logger.log(`Found ${developerCommits.length} commits for developer`);

    // Convert database commits to GitCommitInfo format
    const gitCommits = developerCommits.map((c) => this.mapCommitToGitCommitInfo(c));

    // Generate activities using NEW enhanced AI with diffs or fallback
    let activities: Activity[];

    const aiAvailable = this.aiFallback.isAvailable();

    if (dto.useAI && aiAvailable) {
      this.logger.log('🤖 Generating activities with ENHANCED AI (with diffs)...');
      activities = await this.generateWithEnhancedAI(
        project,
        gitCommits,
        dto.startDate,
        dto.endDate,
        lang,
      );
    } else {
      if (dto.useAI && !aiAvailable) {
        this.logger.warn('⚠️  AI requested but not available. Check GEMINI_API_KEY configuration.');
        this.logger.warn('   Get API key from: https://makersuite.google.com/app/apikey');
      } else {
        this.logger.log('📝 AI disabled by user, using fallback generation');
      }
      activities = this.generateFallbackActivities(gitCommits);
    }

    // Convert to DTOs and persist
    const createDtos = activities.map((activity) =>
      this.mapActivityToDto(activity, developer.id, project.id),
    );

    const savedActivities = await this.bitacoraService.createBulk(createDtos);

    // Invalidate statistics cache
    await this.cacheService.invalidate(`bitacora-stats:${developer.id}`);

    this.logger.log(`✅ Generated ${savedActivities.length} activities successfully`);
    return savedActivities;
  }
}

/**
 * Group of commits by date and type
 */
interface CommitGroup {
  date: Date;
  type: ActivityType;
  commits: GitCommitInfo[];
}
