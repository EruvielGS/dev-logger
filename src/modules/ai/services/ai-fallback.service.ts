import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProviderRegistry } from './ai-provider-registry.service';
import { AIProviderFactory } from './ai-provider-factory.service';
import {
  IAIProvider,
  GenerationOptions,
  CostEstimate,
} from '../interfaces/ai-provider.interface';

/**
 * Circuit breaker state
 */
enum CircuitState {
  CLOSED = 'CLOSED', // Normal operation
  OPEN = 'OPEN', // Provider down, don't try
  HALF_OPEN = 'HALF_OPEN', // Testing if provider recovered
}

/**
 * Provider health status
 */
interface ProviderHealth {
  provider: string;
  failures: number;
  lastFailure?: Date;
  state: CircuitState;
  nextRetry?: Date;
}

/**
 * AI Fallback Service with Circuit Breaker
 * Automatically switches between providers on failure
 */
@Injectable()
export class AIFallbackService implements IAIProvider {
  private readonly logger = new Logger(AIFallbackService.name);
  private readonly failureThreshold: number;
  private readonly retryTimeoutMs: number;
  private readonly halfOpenMaxAttempts: number;
  private providerHealth: Map<string, ProviderHealth>;

  /**
   * Provider name (virtual - represents fallback system)
   */
  readonly name = 'fallback';

  constructor(
    private readonly registry: AIProviderRegistry,
    private readonly factory: AIProviderFactory,
    private readonly configService: ConfigService,
  ) {
    this.failureThreshold = this.configService.get<number>(
      'AI_FAILURE_THRESHOLD',
      3,
    );
    this.retryTimeoutMs = this.configService.get<number>(
      'AI_RETRY_TIMEOUT_MS',
      60000,
    ); // 1 minute
    this.halfOpenMaxAttempts = 1;
    this.providerHealth = new Map();
  }

  /**
   * Initialize fallback service by registering providers
   */
  async initialize(): Promise<void> {
    await this.factory.initializeProviders();
    
    // Initialize health tracking for all providers
    for (const provider of this.registry.getAllProviders()) {
      this.providerHealth.set(provider.name, {
        provider: provider.name,
        failures: 0,
        state: CircuitState.CLOSED,
      });
    }

    this.logger.log('Fallback service initialized with circuit breaker');
  }

  /**
   * Check if fallback service is available (at least one provider is available)
   */
  isAvailable(): boolean {
    return this.getHealthyProvider() !== undefined;
  }

  /**
   * Generate text with automatic fallback
   */
  async generateText(
    prompt: string,
    options?: GenerationOptions,
  ): Promise<string> {
    return await this.executeWithFallback(
      async (provider) => await provider.generateText(prompt, options),
      'generateText',
    );
  }

  /**
   * Generate structured output with automatic fallback
   */
  async generateStructuredOutput<T>(
    prompt: string,
    schema?: any,
    options?: GenerationOptions,
  ): Promise<T> {
    return await this.executeWithFallback(
      async (provider) =>
        await provider.generateStructuredOutput<T>(prompt, schema, options),
      'generateStructuredOutput',
    );
  }

  /**
   * Count tokens using preferred provider
   */
  async countTokens(text: string): Promise<number> {
    const provider = this.getHealthyProvider();
    if (!provider) {
      // Fallback to simple estimation
      return Math.ceil(text.length / 4);
    }

    try {
      return await provider.countTokens(text);
    } catch (error) {
      this.logger.warn(
        `Failed to count tokens with ${provider.name}, using estimation`,
      );
      return Math.ceil(text.length / 4);
    }
  }

  /**
   * Estimate cost using preferred provider
   */
  async estimateCost(
    prompt: string,
    response?: string,
  ): Promise<CostEstimate> {
    const provider = this.getHealthyProvider();
    if (!provider) {
      throw new Error('No AI providers available');
    }

    return await provider.estimateCost(prompt, response);
  }

  /**
   * Execute operation with automatic fallback
   */
  private async executeWithFallback<T>(
    operation: (provider: IAIProvider) => Promise<T>,
    operationName: string,
  ): Promise<T> {
    const providers = this.getProvidersByPriority();

    if (providers.length === 0) {
      throw new Error('No AI providers available');
    }

    let lastError: Error | undefined;

    for (const provider of providers) {
      const health = this.providerHealth.get(provider.name);

      if (!health) continue;

      // Skip if circuit is open and retry timeout not elapsed
      if (
        health.state === CircuitState.OPEN &&
        health.nextRetry &&
        health.nextRetry > new Date()
      ) {
        this.logger.debug(
          `Skipping ${provider.name} - circuit OPEN until ${health.nextRetry.toISOString()}`,
        );
        continue;
      }

      // Transition to HALF_OPEN if retry timeout elapsed
      if (health.state === CircuitState.OPEN && health.nextRetry && health.nextRetry <= new Date()) {
        health.state = CircuitState.HALF_OPEN;
        this.logger.log(`${provider.name} circuit transitioning to HALF_OPEN`);
      }

      try {
        this.logger.debug(
          `Attempting ${operationName} with ${provider.name} (state: ${health.state})`,
        );
        
        const result = await operation(provider);
        
        // Success! Reset circuit
        this.onSuccess(provider.name);
        
        return result;
      } catch (error) {
        lastError = error;
        this.onFailure(provider.name, error);
        
        // Continue to next provider
        this.logger.warn(
          `${provider.name} failed for ${operationName}, trying next provider`,
        );
      }
    }

    // All providers failed
    throw new Error(
      `All AI providers failed: ${lastError?.message || 'Unknown error'}`,
    );
  }

  /**
   * Get providers sorted by priority and health
   */
  private getProvidersByPriority(): IAIProvider[] {
    const order = this.registry.getProviderOrder();
    const providers: IAIProvider[] = [];

    // Add providers in priority order if available
    for (const name of order) {
      const provider = this.registry.getProvider(name);
      if (provider && provider.isAvailable()) {
        providers.push(provider);
      }
    }

    // Add any other available providers not in priority list
    for (const provider of this.registry.getAvailableProviders()) {
      if (!providers.includes(provider)) {
        providers.push(provider);
      }
    }

    return providers;
  }

  /**
   * Get first healthy provider
   */
  private getHealthyProvider(): IAIProvider | undefined {
    const providers = this.getProvidersByPriority();

    for (const provider of providers) {
      const health = this.providerHealth.get(provider.name);
      
      if (!health) continue;
      
      // Only use CLOSED providers
      if (health.state === CircuitState.CLOSED) {
        return provider;
      }
    }

    return undefined;
  }

  /**
   * Handle successful provider call
   */
  private onSuccess(providerName: string): void {
    const health = this.providerHealth.get(providerName);
    
    if (!health) return;

    // Reset on success
    health.failures = 0;
    health.lastFailure = undefined;
    health.nextRetry = undefined;

    if (health.state !== CircuitState.CLOSED) {
      health.state = CircuitState.CLOSED;
      this.logger.log(`${providerName} circuit closed - provider recovered`);
    }
  }

  /**
   * Handle failed provider call
   */
  private onFailure(providerName: string, error: Error): void {
    const health = this.providerHealth.get(providerName);
    
    if (!health) return;

    health.failures++;
    health.lastFailure = new Date();

    this.logger.error(
      `${providerName} failure ${health.failures}/${this.failureThreshold}: ${error.message}`,
    );

    // Open circuit if threshold reached
    if (health.failures >= this.failureThreshold) {
      health.state = CircuitState.OPEN;
      health.nextRetry = new Date(Date.now() + this.retryTimeoutMs);
      
      this.logger.warn(
        `${providerName} circuit OPEN - too many failures (${health.failures}). ` +
        `Will retry after ${health.nextRetry.toISOString()}`,
      );
    }
  }

  /**
   * Get health status for all providers
   */
  getProviderHealthStatus(): ProviderHealth[] {
    return Array.from(this.providerHealth.values());
  }

  /**
   * Manually reset circuit for a provider
   */
  resetCircuit(providerName: string): void {
    const health = this.providerHealth.get(providerName);
    
    if (!health) {
      this.logger.warn(`Provider ${providerName} not found`);
      return;
    }

    health.failures = 0;
    health.state = CircuitState.CLOSED;
    health.nextRetry = undefined;
    
    this.logger.log(`${providerName} circuit manually reset`);
  }
}
