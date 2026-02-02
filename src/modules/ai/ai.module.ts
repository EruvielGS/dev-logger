import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import aiConfig from './config/ai.config';
import { GeminiService } from './services/gemini.service';
import { ClaudeService } from './services/claude.service';
import { OpenAIService } from './services/openai.service';
import { AIProviderRegistry } from './services/ai-provider-registry.service';
import { AIProviderFactory } from './services/ai-provider-factory.service';
import { AIFallbackService } from './services/ai-fallback.service';
import { ActivityClassifierService } from './services/activity-classifier.service';
import { CommitAnalyzerService } from './services/commit-analyzer.service';
import { ActivityGeneratorService } from './services/activity-generator.service';
import { AICacheService } from './services/ai-cache.service';
import { CostTrackingService } from './services/cost-tracking.service';
import { BatchCommitAnalyzerService } from './services/batch-commit-analyzer.service';

@Module({
  imports: [ConfigModule.forFeature(aiConfig)],
  providers: [
    // AI Providers
    GeminiService,
    ClaudeService,
    OpenAIService,
    AIProviderRegistry,
    AIProviderFactory,
    AIFallbackService,
    // AI Services
    ActivityClassifierService,
    CommitAnalyzerService,
    BatchCommitAnalyzerService,
    ActivityGeneratorService,
    AICacheService,
    CostTrackingService,
  ],
  exports: [
    GeminiService,
    ClaudeService,
    OpenAIService,
    AIProviderRegistry,
    AIProviderFactory,
    AIFallbackService,
    ActivityClassifierService,
    CommitAnalyzerService,
    BatchCommitAnalyzerService,
    ActivityGeneratorService,
    AICacheService,
    CostTrackingService,
  ],
})
export class AIModule implements OnModuleInit {
  constructor(private readonly moduleRef: ModuleRef) {}

  async onModuleInit() {
    // Initialize fallback service (which initializes all providers)
    const fallbackService = this.moduleRef.get(AIFallbackService, { strict: false });
    await fallbackService.initialize();
  }
}
