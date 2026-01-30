import { Injectable, Logger } from '@nestjs/common';
import { AIFallbackService } from './ai-fallback.service';
import { ActivityClassifierService } from './activity-classifier.service';
import { CommitAnalysis, Activity, ActivityType, ConfidenceLevel } from '../interfaces';
import { GitCommitInfo } from '../../git/services/local-git.service';

/**
 * Service for generating bitacora activities from analyzed commits
 */
@Injectable()
export class ActivityGeneratorService {
  private readonly logger = new Logger(ActivityGeneratorService.name);

  constructor(
    private readonly aiFallback: AIFallbackService,
    private readonly activityClassifier: ActivityClassifierService,
  ) {}

  /**
   * Generate activities from analyzed commits
   */
  async generateActivities(
    commits: GitCommitInfo[],
    analyses: CommitAnalysis[],
  ): Promise<Activity[]> {
    this.logger.log(`Generating activities from ${commits.length} commits`);

    // Group commits by date and type
    const groups = this.groupCommits(commits, analyses);

    // Generate activities from groups
    const activities: Activity[] = [];

    for (const group of groups) {
      const activity = await this.createActivity(group);
      activities.push(activity);
    }

    this.logger.log(`Generated ${activities.length} activities from ${commits.length} commits`);
    return activities;
  }

  /**
   * Group commits into logical activities
   */
  private groupCommits(
    commits: GitCommitInfo[],
    analyses: CommitAnalysis[],
  ): CommitGroup[] {
    const groups: CommitGroup[] = [];

    // Create map of commit hash to analysis
    const analysisMap = new Map<string, CommitAnalysis>();
    commits.forEach((commit, index) => {
      analysisMap.set(commit.hash, analyses[index]);
    });

    // Group by date and activity type
    const dayGroups = new Map<string, Map<ActivityType, CommitGroup>>();

    for (const commit of commits) {
      const analysis = analysisMap.get(commit.hash);
      if (!analysis) continue;

      // Get date key (YYYY-MM-DD)
      const date = new Date(commit.date);
      const dateKey = date.toISOString().split('T')[0];

      // Get or create day group
      if (!dayGroups.has(dateKey)) {
        dayGroups.set(dateKey, new Map());
      }
      const typeGroups = dayGroups.get(dateKey)!;

      // Get or create type group
      if (!typeGroups.has(analysis.activityType)) {
        typeGroups.set(analysis.activityType, {
          date,
          type: analysis.activityType,
          commits: [],
          analyses: [],
        });
      }

      const group = typeGroups.get(analysis.activityType)!;
      group.commits.push(commit);
      group.analyses.push(analysis);
    }

    // Flatten groups
    for (const typeGroups of dayGroups.values()) {
      groups.push(...typeGroups.values());
    }

    return groups;
  }

  /**
   * Create activity from commit group
   */
  private async createActivity(group: CommitGroup): Promise<Activity> {
    const { commits, analyses, date, type } = group;

    // Merge descriptions
    const description = this.mergeDescriptions(analyses);

    // Calculate total hours
    const hours = analyses.reduce((sum, a) => sum + a.estimatedHours, 0);

    // Aggregate notes
    const notes = analyses
      .map(a => a.notes)
      .filter(n => n.length > 0)
      .join('\n\n');

    // Determine confidence
    const confidence = this.calculateConfidence(analyses);

    // Collect tags
    const tags = new Set<string>();
    analyses.forEach(a => a.tags.forEach(tag => tags.add(tag)));

    // Get AI model from first analysis
    const aiModel = analyses[0]?.metadata?.aiModel || 'unknown';

    // Use multi-factor classifier to refine activity type
    const files = commits.flatMap(c => c.files.map(f => (f as any).path || ''));
    const message = commits.map(c => c.message).join('\n');
    
    const classification = this.activityClassifier.classify({
      aiSuggestion: type,
      files,
      message,
    });

    // Use classified type if confidence is high enough
    const finalType = classification.confidence >= 0.6 ? classification.type : type;
    
    this.logger.debug(`Activity classification: ${type} → ${finalType} (confidence: ${classification.confidence.toFixed(2)})`);

    return {
      date,
      type: finalType,
      description,
      notes,
      hours: Math.round(hours * 2) / 2, // Round to nearest 0.5
      commits: commits.map(c => c.hash),
      confidence,
      aiGenerated: true,
      aiModel,
      tags: Array.from(tags),
    };
  }

  /**
   * Merge multiple descriptions into one
   */
  private mergeDescriptions(analyses: CommitAnalysis[]): string {
    if (analyses.length === 0) return 'Code changes';
    if (analyses.length === 1) return analyses[0].activityDescription;

    // Find common themes
    const descriptions = analyses.map(a => a.activityDescription);
    
    // If all descriptions are similar, use the first one
    if (this.areSimilar(descriptions)) {
      return descriptions[0];
    }

    // Otherwise, create a summary
    const type = analyses[0].activityType;
    const fileCount = new Set(analyses.flatMap(a => a.metadata?.filesAnalyzed || 0)).size;
    
    return `${this.getTypeLabel(type)} work involving ${fileCount} files`;
  }

  /**
   * Check if descriptions are similar
   */
  private areSimilar(descriptions: string[]): boolean {
    if (descriptions.length < 2) return true;

    const first = descriptions[0].toLowerCase();
    return descriptions.every(d => {
      const similarity = this.calculateSimilarity(first, d.toLowerCase());
      return similarity > 0.7;
    });
  }

  /**
   * Calculate similarity between two strings (simple version)
   */
  private calculateSimilarity(a: string, b: string): number {
    const wordsA = new Set(a.split(/\s+/));
    const wordsB = new Set(b.split(/\s+/));
    
    const intersection = new Set([...wordsA].filter(w => wordsB.has(w)));
    const union = new Set([...wordsA, ...wordsB]);
    
    return intersection.size / union.size;
  }

  /**
   * Calculate overall confidence from multiple analyses
   */
  private calculateConfidence(analyses: CommitAnalysis[]): ConfidenceLevel {
    const confidenceScores = analyses.map(a => {
      if (a.confidence === ConfidenceLevel.HIGH) return 3;
      if (a.confidence === ConfidenceLevel.MEDIUM) return 2;
      return 1;
    });

    const avgScore = confidenceScores.reduce((a, b) => a + b, 0) / confidenceScores.length;

    if (avgScore >= 2.5) return ConfidenceLevel.HIGH;
    if (avgScore >= 1.5) return ConfidenceLevel.MEDIUM;
    return ConfidenceLevel.LOW;
  }

  /**
   * Get label for activity type
   */
  private getTypeLabel(type: ActivityType): string {
    const labels: Record<ActivityType, string> = {
      [ActivityType.BACKEND]: 'Backend',
      [ActivityType.FRONTEND]: 'Frontend',
      [ActivityType.DEVOPS]: 'DevOps',
      [ActivityType.TESTING]: 'Testing',
      [ActivityType.DOCUMENTATION]: 'Documentation',
      [ActivityType.REFACTORING]: 'Refactoring',
      [ActivityType.BUGFIX]: 'Bug fix',
      [ActivityType.FEATURE]: 'Feature',
      [ActivityType.RESEARCH]: 'Research',
      [ActivityType.MEETING]: 'Meeting',
      [ActivityType.CODE_REVIEW]: 'Code review',
    };

    return labels[type] || 'Development';
  }
}

/**
 * Group of related commits
 */
interface CommitGroup {
  date: Date;
  type: ActivityType;
  commits: GitCommitInfo[];
  analyses: CommitAnalysis[];
}
