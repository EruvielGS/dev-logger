import { Injectable, Logger } from '@nestjs/common';
import { ActivityType } from '../interfaces/ai.interface';

/**
 * File classification patterns
 */
const FILE_PATTERNS: Record<ActivityType, RegExp[]> = {
  [ActivityType.BACKEND]: [
    /\.(ts|js|py|java|go|rs|cpp|c|h)$/i,
    /src\/.*\.(ts|js|py|java)$/i,
    /server|api|service|controller|repository/i,
  ],
  [ActivityType.FRONTEND]: [
    /\.(tsx|jsx|vue|svelte)$/i,
    /components?\/|pages?\/|views?\/|ui\//i,
    /\.css|\.scss|\.sass|\.less$/i,
  ],
  [ActivityType.DEVOPS]: [
    /Dockerfile|docker-compose|\.dockerignore/i,
    /\.github\/workflows|\.gitlab-ci|\.circleci/i,
    /kubernetes|k8s|helm/i,
    /deploy|infrastructure|terraform/i,
  ],
  [ActivityType.TESTING]: [
    /\.spec\.(ts|js)$/i,
    /\.test\.(ts|js)$/i,
    /test\/.*\.(ts|js|py|java)$/i,
    /__tests__\//i,
  ],
  [ActivityType.DOCUMENTATION]: [
    /\.(md|txt|rst|adoc)$/i,
    /README|CHANGELOG|LICENSE|CONTRIBUTING/i,
    /docs?\//i,
  ],
  [ActivityType.REFACTORING]: [
    /refactor|cleanup|improve|optimize/i,
  ],
  [ActivityType.BUGFIX]: [
    /fix|bug|patch|hotfix/i,
  ],
  [ActivityType.FEATURE]: [
    /feat|feature|add|implement/i,
  ],
  [ActivityType.RESEARCH]: [
    /research|poc|prototype|experiment/i,
  ],
  [ActivityType.MEETING]: [],
  [ActivityType.CODE_REVIEW]: [
    /review|pr|pull.*request/i,
  ],
};

/**
 * Commit message patterns
 */
const MESSAGE_PATTERNS: Record<ActivityType, RegExp[]> = {
  [ActivityType.BACKEND]: [
    /api|endpoint|server|database|backend/i,
    /service|controller|repository|model/i,
  ],
  [ActivityType.FRONTEND]: [
    /ui|component|view|page|frontend/i,
    /style|css|layout|responsive/i,
  ],
  [ActivityType.DEVOPS]: [
    /deploy|ci\/cd|pipeline|docker|kubernetes/i,
    /infrastructure|terraform|ansible/i,
  ],
  [ActivityType.TESTING]: [
    /^test|add test|test coverage/i,
    /unit test|integration test|e2e test/i,
  ],
  [ActivityType.DOCUMENTATION]: [
    /^docs|update docs|add docs/i,
    /documentation|readme/i,
  ],
  [ActivityType.REFACTORING]: [
    /^refactor|^cleanup|^improve/i,
    /optimize|restructure|simplify/i,
  ],
  [ActivityType.BUGFIX]: [
    /^fix|^bugfix|^hotfix/i,
    /resolve|fixes|bug/i,
  ],
  [ActivityType.FEATURE]: [
    /^feat|^add|^implement/i,
    /new feature|add feature/i,
  ],
  [ActivityType.RESEARCH]: [
    /research|investigate|explore|study/i,
    /poc|proof.*concept|experiment/i,
  ],
  [ActivityType.MEETING]: [
    /meeting|discussion|standup|retro/i,
  ],
  [ActivityType.CODE_REVIEW]: [
    /review|pr|pull request/i,
  ],
};

/**
 * Activity classification result
 */
export interface ClassificationResult {
  type: ActivityType;
  confidence: number;
  scores: Record<ActivityType, number>;
  factors: {
    ai: number;
    files: number;
    patterns: number;
    history: number;
  };
}

/**
 * Historical pattern data
 */
interface HistoricalPattern {
  developerId: string;
  projectId: string;
  activityType: ActivityType;
  count: number;
  lastUsed: Date;
}

/**
 * Activity Classifier Service
 * Multi-factor classification: AI (40%), Files (30%), Patterns (20%), History (10%)
 */
@Injectable()
export class ActivityClassifierService {
  private readonly logger = new Logger(ActivityClassifierService.name);
  private historicalPatterns: Map<string, HistoricalPattern>;

  // Scoring weights
  private readonly AI_WEIGHT = 0.40;
  private readonly FILES_WEIGHT = 0.30;
  private readonly PATTERNS_WEIGHT = 0.20;
  private readonly HISTORY_WEIGHT = 0.10;

  constructor() {
    this.historicalPatterns = new Map();
  }

  /**
   * Classify activity using multi-factor scoring
   */
  classify(data: {
    aiSuggestion?: ActivityType;
    files?: string[];
    message?: string;
    developerId?: string;
    projectId?: string;
  }): ClassificationResult {
    const scores: Record<ActivityType, number> = this.initializeScores();
    const factors = { ai: 0, files: 0, patterns: 0, history: 0 };

    // Factor 1: AI Suggestion (40%)
    if (data.aiSuggestion) {
      scores[data.aiSuggestion] += this.AI_WEIGHT;
      factors.ai = this.AI_WEIGHT;
    }

    // Factor 2: File Analysis (30%)
    if (data.files && data.files.length > 0) {
      const fileScores = this.analyzeFiles(data.files);
      factors.files = this.FILES_WEIGHT;
      
      for (const type of Object.keys(fileScores) as ActivityType[]) {
        scores[type] += fileScores[type] * this.FILES_WEIGHT;
      }
    }

    // Factor 3: Commit Message Patterns (20%)
    if (data.message) {
      const patternScores = this.analyzeMessage(data.message);
      factors.patterns = this.PATTERNS_WEIGHT;
      
      for (const type of Object.keys(patternScores) as ActivityType[]) {
        scores[type] += patternScores[type] * this.PATTERNS_WEIGHT;
      }
    }

    // Factor 4: Historical Patterns (10%)
    if (data.developerId && data.projectId) {
      const historyScores = this.analyzeHistory(data.developerId, data.projectId);
      factors.history = this.HISTORY_WEIGHT;
      
      for (const type of Object.keys(historyScores) as ActivityType[]) {
        scores[type] += historyScores[type] * this.HISTORY_WEIGHT;
      }
    }

    // Find best match
    const bestType = this.getBestMatch(scores);
    const confidence = scores[bestType];

    this.logger.debug(
      `Classified as ${bestType} with confidence ${confidence.toFixed(2)}`,
    );

    return {
      type: bestType,
      confidence,
      scores,
      factors,
    };
  }

  /**
   * Analyze files to determine activity type
   */
  private analyzeFiles(files: string[]): Record<ActivityType, number> {
    const scores = this.initializeScores();
    const totalFiles = files.length;

    for (const file of files) {
      for (const type of Object.keys(FILE_PATTERNS) as ActivityType[]) {
        const patterns = FILE_PATTERNS[type];
        
        for (const pattern of patterns) {
          if (pattern.test(file)) {
            scores[type] += 1 / totalFiles;
            break; // Count each file only once per type
          }
        }
      }
    }

    // Normalize scores to 0-1 range
    const maxScore = Math.max(...Object.values(scores));
    if (maxScore > 0) {
      for (const type of Object.keys(scores) as ActivityType[]) {
        scores[type] = scores[type] / maxScore;
      }
    }

    return scores;
  }

  /**
   * Analyze commit message patterns
   */
  private analyzeMessage(message: string): Record<ActivityType, number> {
    const scores = this.initializeScores();

    for (const type of Object.keys(MESSAGE_PATTERNS) as ActivityType[]) {
      const patterns = MESSAGE_PATTERNS[type];
      
      for (const pattern of patterns) {
        if (pattern.test(message)) {
          scores[type] += 0.5; // Each pattern match adds 0.5
        }
      }
    }

    // Normalize scores to 0-1 range
    const maxScore = Math.max(...Object.values(scores));
    if (maxScore > 0) {
      for (const type of Object.keys(scores) as ActivityType[]) {
        scores[type] = Math.min(scores[type] / maxScore, 1.0);
      }
    }

    return scores;
  }

  /**
   * Analyze historical patterns for developer/project
   */
  private analyzeHistory(
    developerId: string,
    projectId: string,
  ): Record<ActivityType, number> {
    const scores = this.initializeScores();
    const key = `${developerId}:${projectId}`;

    // Find all patterns for this developer+project
    const patterns: HistoricalPattern[] = [];
    this.historicalPatterns.forEach((pattern) => {
      if (pattern.developerId === developerId && pattern.projectId === projectId) {
        patterns.push(pattern);
      }
    });

    if (patterns.length === 0) {
      return scores;
    }

    // Calculate total counts
    const totalCount = patterns.reduce((sum, p) => sum + p.count, 0);

    // Calculate scores based on frequency
    for (const pattern of patterns) {
      scores[pattern.activityType] = pattern.count / totalCount;
    }

    return scores;
  }

  /**
   * Learn from classified activity to improve future predictions
   */
  learnFromActivity(
    activityType: ActivityType,
    developerId: string,
    projectId: string,
  ): void {
    const key = `${developerId}:${projectId}:${activityType}`;
    const existing = this.historicalPatterns.get(key);

    if (existing) {
      existing.count++;
      existing.lastUsed = new Date();
    } else {
      this.historicalPatterns.set(key, {
        developerId,
        projectId,
        activityType,
        count: 1,
        lastUsed: new Date(),
      });
    }

    this.logger.debug(
      `Learned pattern: ${developerId}/${projectId} → ${activityType}`,
    );
  }

  /**
   * Get historical patterns for a developer/project
   */
  getHistoricalPatterns(
    developerId: string,
    projectId: string,
  ): HistoricalPattern[] {
    const patterns: HistoricalPattern[] = [];

    this.historicalPatterns.forEach((pattern) => {
      if (pattern.developerId === developerId && pattern.projectId === projectId) {
        patterns.push(pattern);
      }
    });

    return patterns.sort((a, b) => b.count - a.count);
  }

  /**
   * Clear historical patterns (for testing or reset)
   */
  clearHistory(): void {
    this.historicalPatterns.clear();
    this.logger.log('Historical patterns cleared');
  }

  /**
   * Initialize all scores to 0
   */
  private initializeScores(): Record<ActivityType, number> {
    return {
      [ActivityType.BACKEND]: 0,
      [ActivityType.FRONTEND]: 0,
      [ActivityType.DEVOPS]: 0,
      [ActivityType.TESTING]: 0,
      [ActivityType.DOCUMENTATION]: 0,
      [ActivityType.REFACTORING]: 0,
      [ActivityType.BUGFIX]: 0,
      [ActivityType.FEATURE]: 0,
      [ActivityType.RESEARCH]: 0,
      [ActivityType.MEETING]: 0,
      [ActivityType.CODE_REVIEW]: 0,
    };
  }

  /**
   * Get activity type with highest score
   */
  private getBestMatch(scores: Record<ActivityType, number>): ActivityType {
    let bestType = ActivityType.BACKEND;
    let bestScore = 0;

    for (const type of Object.keys(scores) as ActivityType[]) {
      if (scores[type] > bestScore) {
        bestScore = scores[type];
        bestType = type;
      }
    }

    return bestType;
  }
}
