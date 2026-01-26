import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import aiConfig from './config/ai.config';
import { GeminiService } from './services/gemini.service';
import { ClaudeService } from './services/claude.service';
import { OpenAIService } from './services/openai.service';
import { AIProviderRegistry } from './services/ai-provider-registry.service';
import { AIProviderFactory } from './services/ai-provider-factory.service';
import { CommitAnalyzerService } from './services/commit-analyzer.service';
import { ActivityGeneratorService } from './services/activity-generator.service';
import { AICacheService } from './services/ai-cache.service';
import { CostTrackingService } from './services/cost-tracking.service';

@Module({
  imports: [
    ConfigModule.forFeature(aiConfig),
  ],
  providers: [
    // AI Providers
    GeminiService,
    ClaudeService,
    OpenAIService,
    AIProviderRegistry,
    AIProviderFactory,
    // AI Services
    CommitAnalyzerService,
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
    CommitAnalyzerService,
    ActivityGeneratorService,
    AICacheService,
    CostTrackingService,
  ],
})
export class AIModule {}
