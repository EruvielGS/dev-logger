import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GeminiService } from './gemini.service';
import { AIProviderRegistry } from './ai-provider-registry.service';

/**
 * Factory for creating and initializing AI providers
 */
@Injectable()
export class AIProviderFactory {
  private readonly logger = new Logger(AIProviderFactory.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly geminiService: GeminiService,
    private readonly registry: AIProviderRegistry,
  ) {}

  /**
   * Initialize all configured providers and register them
   */
  async initializeProviders(): Promise<void> {
    this.logger.log('Initializing AI providers...');

    // Register Gemini (always available if configured)
    if (this.geminiService.isAvailable()) {
      this.registry.registerProvider(this.geminiService);
    }

    // TODO: Register Claude when implemented
    // if (this.claudeService.isAvailable()) {
    //   this.registry.registerProvider(this.claudeService);
    // }

    // TODO: Register OpenAI when implemented
    // if (this.openaiService.isAvailable()) {
    //   this.registry.registerProvider(this.openaiService);
    // }

    // Set preferred order from config
    const preferredOrder = this.configService
      .get<string>('AI_PROVIDER_PRIORITY', 'gemini')
      .split(',')
      .map(p => p.trim());

    this.registry.setPreferredOrder(preferredOrder);

    const available = this.registry.getAvailableProviders();
    this.logger.log(
      `Initialized ${available.length} provider(s): ${available.map(p => p.name).join(', ')}`,
    );
  }
}
