import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsageStats } from '../interfaces';

/**
 * Model pricing (per 1M tokens)
 */
const MODEL_PRICING = {
  'gemini-1.5-flash': {
    input: 0.075, // $0.075 per 1M input tokens
    output: 0.30, // $0.30 per 1M output tokens
  },
  'gemini-1.5-pro': {
    input: 1.25,
    output: 5.00,
  },
};

/**
 * Usage record
 */
interface UsageRecord {
  timestamp: Date;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
}

/**
 * Service for tracking AI usage and costs
 */
@Injectable()
export class CostTrackingService {
  private readonly logger = new Logger(CostTrackingService.name);
  private readonly records: UsageRecord[] = [];
  private totalCost = 0;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Track AI usage
   */
  trackUsage(model: string, inputTokens: number, outputTokens: number): void {
    const enabled = this.configService.get<boolean>('ai.costTracking.enabled');
    if (!enabled) return;

    const pricing = MODEL_PRICING[model as keyof typeof MODEL_PRICING] || MODEL_PRICING['gemini-1.5-flash'];
    
    const inputCost = (inputTokens / 1_000_000) * pricing.input;
    const outputCost = (outputTokens / 1_000_000) * pricing.output;
    const cost = inputCost + outputCost;

    const record: UsageRecord = {
      timestamp: new Date(),
      model,
      inputTokens,
      outputTokens,
      cost,
    };

    this.records.push(record);
    this.totalCost += cost;

    this.logger.debug(
      `Usage tracked: ${model}, input=${inputTokens}, output=${outputTokens}, cost=$${cost.toFixed(4)}`,
    );

    // Check alert threshold
    this.checkAlertThreshold();
  }

  /**
   * Get usage statistics for a period
   */
  getUsageStats(period: 'day' | 'week' | 'month' = 'day'): UsageStats {
    const now = new Date();
    const start = new Date(now);

    if (period === 'day') {
      start.setDate(start.getDate() - 1);
    } else if (period === 'week') {
      start.setDate(start.getDate() - 7);
    } else {
      start.setMonth(start.getMonth() - 1);
    }

    const periodRecords = this.records.filter(r => r.timestamp >= start);

    const totalInputTokens = periodRecords.reduce((sum, r) => sum + r.inputTokens, 0);
    const totalOutputTokens = periodRecords.reduce((sum, r) => sum + r.outputTokens, 0);
    const estimatedCost = periodRecords.reduce((sum, r) => sum + r.cost, 0);

    return {
      totalRequests: periodRecords.length,
      totalInputTokens,
      totalOutputTokens,
      estimatedCost,
      period: {
        start,
        end: now,
      },
    };
  }

  /**
   * Get total cost
   */
  getTotalCost(): number {
    return this.totalCost;
  }

  /**
   * Reset statistics
   */
  reset(): void {
    this.records.length = 0;
    this.totalCost = 0;
    this.logger.log('Cost tracking reset');
  }

  /**
   * Check if cost exceeds alert threshold
   */
  private checkAlertThreshold(): void {
    const threshold = this.configService.get<number>('ai.costTracking.alertThreshold');
    
    if (threshold && this.totalCost >= threshold) {
      this.logger.warn(
        `⚠️  AI cost alert: Total cost $${this.totalCost.toFixed(2)} exceeds threshold $${threshold}`,
      );
    }
  }
}
