import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { BitacoraService } from './bitacora.service';
import { GitService } from '../../git/git.service';
import { AIFallbackService } from '../../ai/services/ai-fallback.service';
import { ActivityClassifierService } from '../../ai/services/activity-classifier.service';
import { CommitAnalyzerService } from '../../ai/services/commit-analyzer.service';
import { ActivityGeneratorService } from '../../ai/services/activity-generator.service';
import { AICacheService } from '../../ai/services/ai-cache.service';
import { ProjectsService } from '../../projects/projects.service';
import { DevelopersService } from '../../developers/developers.service';
import { GenerateBitacoraDto, CreateActivityDto } from '../dto';
import { BitacoraActivity } from '../entities/bitacora-activity.entity';
import { Activity, ActivityType, ConfidenceLevel } from '../../ai/interfaces';
import { GitCommitInfo } from '../../git/services/local-git.service';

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
    private readonly activityGenerator: ActivityGeneratorService,
    private readonly cacheService: AICacheService,
    private readonly projectsService: ProjectsService,
    private readonly developersService: DevelopersService,
  ) {}

  /**
   * Generate bitacora activities from Git commits
   */
  async generate(dto: GenerateBitacoraDto): Promise<BitacoraActivity[]> {
    this.logger.log(`Generating bitacora for developer ${dto.developerId}, project ${dto.projectId}`);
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

    // 2. Get commits from Git repository
    this.logger.log(`Fetching commits from ${project.repository}`);
    
    // First analyze repository to ensure commits are in database
    await this.gitService.analyzeRepository(
      project.id,
      dto.startDate,
      dto.endDate,
    );

    // Get commits from database for this project
    const projectCommits = await this.gitService.findByProject(project.id);
    
    // Filter by date range
    const allCommits = projectCommits.filter(commit => {
      const commitDate = new Date(commit.date);
      return commitDate >= dto.startDate && commitDate <= dto.endDate;
    });

    if (allCommits.length === 0) {
      this.logger.warn('No commits found for this period');
      throw new NotFoundException(
        `No commits found for period ${dto.startDate.toISOString()} to ${dto.endDate.toISOString()}`,
      );
    }

    // Filter commits by developer's identities
    const developerCommits = this.filterCommitsByDeveloper(allCommits, developer);

    if (developerCommits.length === 0) {
      this.logger.warn('No commits found for this developer');
      throw new NotFoundException(
        `No commits found for developer ${developer.name} in this period`,
      );
    }

    this.logger.log(`Found ${developerCommits.length} commits for developer`);

    // Convert database commits to GitCommitInfo format
    const gitCommits = developerCommits.map(c => this.mapCommitToGitCommitInfo(c));

    // 3. Generate activities using AI or fallback
    let activities: Activity[];

    if (dto.useAI && this.aiFallback.isAvailable()) {
      activities = await this.generateWithAI(gitCommits, project.name);
    } else {
      this.logger.log('Using fallback generation (AI disabled or unavailable)');
      activities = this.generateFallbackActivities(gitCommits);
    }

    // 4. Convert to DTOs and persist
    const createDtos = activities.map(activity =>
      this.mapActivityToDto(activity, developer.id, project.id),
    );

    const savedActivities = await this.bitacoraService.createBulk(createDtos);

    // 5. Invalidate statistics cache
    await this.cacheService.invalidate(`bitacora-stats:${developer.id}`);

    this.logger.log(`Generated ${savedActivities.length} activities successfully`);
    return savedActivities;
  }

  /**
   * Generate activities using AI
   */
  private async generateWithAI(
    commits: GitCommitInfo[],
    projectContext: string,
  ): Promise<Activity[]> {
    this.logger.log(`Analyzing ${commits.length} commits with AI`);

    try {
      // Analyze each commit with AI
      const analyses = await this.commitAnalyzer.batchAnalyze(commits, projectContext);

      // Generate grouped activities
      const activities = await this.activityGenerator.generateActivities(commits, analyses);

      this.logger.log(`AI generated ${activities.length} activities from ${commits.length} commits`);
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
        notes: `Based on ${group.commits.length} commits. ${group.commits.map(c => c.hash.substring(0, 7)).join(', ')}`,
        hours: this.estimateHours(group.commits),
        commits: group.commits.map(c => c.hash),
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
  private filterCommitsByDeveloper(
    commits: any[],
    developer: any,
  ): any[] {
    const identities = developer.gitIdentities || [];
    const emails = identities
      .filter((i: any) => i.type === 'email')
      .map((i: any) => i.value.toLowerCase());
    const names = identities
      .filter((i: any) => i.type === 'name')
      .map((i: any) => i.value.toLowerCase());

    return commits.filter(commit => {
      const commitEmail = (commit.authorEmail || '').toLowerCase();
      const commitAuthor = (commit.authorName || '').toLowerCase();

      return emails.includes(commitEmail) || names.includes(commitAuthor);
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
      'BACKEND': ActivityType.BACKEND,
      'FRONTEND': ActivityType.FRONTEND,
      'TEST': ActivityType.TESTING,
      'DOCS': ActivityType.DOCUMENTATION,
      'CONFIG': ActivityType.DEVOPS,
    };

    return typeMap[fileType] || ActivityType.FEATURE;
  }

  /**
   * Generate fallback description
   */
  private generateFallbackDescription(group: CommitGroup): string {
    const typeLabel = group.type.toLowerCase();
    const fileCount = new Set(
      group.commits.flatMap(c => c.files.map((f: any) => f.file)),
    ).size;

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
    const totalLines = commits.reduce(
      (sum, c) => sum + c.linesAdded + c.linesDeleted,
      0,
    );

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

    commits.forEach(commit => {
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
}

/**
 * Group of commits by date and type
 */
interface CommitGroup {
  date: Date;
  type: ActivityType;
  commits: GitCommitInfo[];
}
