import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import aiConfig from './config/ai.config';
import { GeminiService } from './services/gemini.service';
import { CommitAnalyzerService } from './services/commit-analyzer.service';
import { ActivityGeneratorService } from './services/activity-generator.service';
import { AICacheService } from './services/ai-cache.service';
import { CostTrackingService } from './services/cost-tracking.service';

@Module({
  imports: [
    ConfigModule.forFeature(aiConfig),
  ],
  providers: [
    GeminiService,
    CommitAnalyzerService,
    ActivityGeneratorService,
    AICacheService,
    CostTrackingService,
  ],
  exports: [
    GeminiService,
    CommitAnalyzerService,
    ActivityGeneratorService,
    AICacheService,
    CostTrackingService,
  ],
})
export class AIModule {}
