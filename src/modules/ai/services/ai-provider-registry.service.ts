import { Injectable, Logger } from '@nestjs/common';
import { IAIProvider } from '../interfaces/ai-provider.interface';

/**
 * Registry for AI providers
 * Manages available AI providers and provider selection
 */
@Injectable()
export class AIProviderRegistry {
  private readonly logger = new Logger(AIProviderRegistry.name);
  private providers = new Map<string, IAIProvider>();
  private preferredOrder: string[] = [];

  /**
   * Register a provider
   */
  registerProvider(provider: IAIProvider): void {
    this.providers.set(provider.name, provider);
    this.logger.log(`Provider registered: ${provider.name}`);
  }

  /**
   * Get a specific provider by name
   */
  getProvider(name: string): IAIProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Get all registered providers
   */
  getAllProviders(): IAIProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get all available (configured) providers
   */
  getAvailableProviders(): IAIProvider[] {
    return this.getAllProviders().filter(p => p.isAvailable());
  }

  /**
   * Set preferred provider order
   */
  setPreferredOrder(order: string[]): void {
    this.preferredOrder = order;
    this.logger.log(`Preferred provider order set: ${order.join(', ')}`);
  }

  /**
   * Get preferred provider (first available in priority order)
   */
  getPreferredProvider(): IAIProvider | undefined {
    // Try preferred order first
    for (const name of this.preferredOrder) {
      const provider = this.providers.get(name);
      if (provider && provider.isAvailable()) {
        return provider;
      }
    }

    // Fallback to any available provider
    const available = this.getAvailableProviders();
    return available.length > 0 ? available[0] : undefined;
  }

  /**
   * Get provider names in order of preference
   */
  getProviderOrder(): string[] {
    return [...this.preferredOrder];
  }
}
