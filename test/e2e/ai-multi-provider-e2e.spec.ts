import { Test, TestingModule } from '@nestjs/testing';
import { GeminiService } from '../../src/modules/ai/services/gemini.service';
import { ClaudeService } from '../../src/modules/ai/services/claude.service';
import { OpenAIService } from '../../src/modules/ai/services/openai.service';
import { AIProviderRegistry } from '../../src/modules/ai/services/ai-provider-registry.service';
import { AIProviderFactory } from '../../src/modules/ai/services/ai-provider-factory.service';
import { AIFallbackService } from '../../src/modules/ai/services/ai-fallback.service';
import { ActivityClassifierService } from '../../src/modules/ai/services/activity-classifier.service';
import { ConfigModule } from '@nestjs/config';
import aiConfig from '../../src/modules/ai/config/ai.config';
import { ActivityType } from '../../src/modules/ai/interfaces/ai.interface';

/**
 * E2E Tests for Multi-Provider AI System
 * Tests AI provider abstraction, fallback mechanism, and classification
 */
describe('AI Multi-Provider E2E Tests', () => {
  let geminiService: GeminiService;
  let claudeService: ClaudeService;
  let openaiService: OpenAIService;
  let registry: AIProviderRegistry;
  let factory: AIProviderFactory;
  let fallbackService: AIFallbackService;
  let classifierService: ActivityClassifierService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forFeature(aiConfig)],
      providers: [
        GeminiService,
        ClaudeService,
        OpenAIService,
        AIProviderRegistry,
        AIProviderFactory,
        AIFallbackService,
        ActivityClassifierService,
      ],
    }).compile();

    geminiService = module.get<GeminiService>(GeminiService);
    claudeService = module.get<ClaudeService>(ClaudeService);
    openaiService = module.get<OpenAIService>(OpenAIService);
    registry = module.get<AIProviderRegistry>(AIProviderRegistry);
    factory = module.get<AIProviderFactory>(AIProviderFactory);
    fallbackService = module.get<AIFallbackService>(AIFallbackService);
    classifierService = module.get<ActivityClassifierService>(ActivityClassifierService);

    // Initialize providers
    await fallbackService.initialize();
  });

  describe('Provider Registration', () => {
    it('should have registered all available providers', () => {
      const providers = registry.getAllProviders();
      expect(providers.length).toBeGreaterThan(0);
      
      // At least Gemini should be available (others depend on API keys)
      const providerNames = providers.map(p => p.name);
      expect(providerNames).toContain('gemini');
    });

    it('should return available providers only', () => {
      const available = registry.getAvailableProviders();
      
      available.forEach(provider => {
        expect(provider.isAvailable()).toBe(true);
      });
    });

    it('should have a preferred provider', () => {
      const preferred = registry.getPreferredProvider();
      
      if (preferred) {
        expect(preferred.isAvailable()).toBe(true);
      }
    });
  });

  describe('Provider Functionality', () => {
    it('Gemini: should check availability', () => {
      const isAvailable = geminiService.isAvailable();
      expect(typeof isAvailable).toBe('boolean');
      
      if (isAvailable) {
        console.log('✓ Gemini is configured and available');
      } else {
        console.log('⚠ Gemini is not configured (no API key)');
      }
    });

    it('Claude: should check availability', () => {
      const isAvailable = claudeService.isAvailable();
      expect(typeof isAvailable).toBe('boolean');
      
      if (isAvailable) {
        console.log('✓ Claude is configured and available');
      } else {
        console.log('⚠ Claude is not configured (no API key)');
      }
    });

    it('OpenAI: should check availability', () => {
      const isAvailable = openaiService.isAvailable();
      expect(typeof isAvailable).toBe('boolean');
      
      if (isAvailable) {
        console.log('✓ OpenAI is configured and available');
      } else {
        console.log('⚠ OpenAI is not configured (no API key)');
      }
    });

    it('should have provider names', () => {
      expect(geminiService.name).toBe('gemini');
      expect(claudeService.name).toBe('claude');
      expect(openaiService.name).toBe('openai');
    });
  });

  describe('Fallback Service', () => {
    it('should be available if at least one provider is available', () => {
      const isAvailable = fallbackService.isAvailable();
      
      const availableProviders = registry.getAvailableProviders();
      expect(isAvailable).toBe(availableProviders.length > 0);
    });

    it('should track provider health status', () => {
      const healthStatus = fallbackService.getProviderHealthStatus();
      
      expect(Array.isArray(healthStatus)).toBe(true);
      expect(healthStatus.length).toBeGreaterThan(0);
      
      healthStatus.forEach(health => {
        expect(health).toHaveProperty('provider');
        expect(health).toHaveProperty('failures');
        expect(health).toHaveProperty('state');
        expect(['CLOSED', 'OPEN', 'HALF_OPEN']).toContain(health.state);
      });
    });

    it('should be able to reset circuit manually', () => {
      const providers = registry.getAllProviders();
      
      if (providers.length > 0) {
        const providerName = providers[0].name;
        
        expect(() => {
          fallbackService.resetCircuit(providerName);
        }).not.toThrow();
      }
    });
  });

  describe('Activity Classifier', () => {
    it('should classify based on AI suggestion', () => {
      const result = classifierService.classify({
        aiSuggestion: ActivityType.BACKEND,
      });

      expect(result.type).toBe(ActivityType.BACKEND);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.factors.ai).toBe(0.40);
    });

    it('should classify based on file patterns', () => {
      const result = classifierService.classify({
        files: [
          'src/controllers/user.controller.ts',
          'src/services/auth.service.ts',
          'src/repositories/user.repository.ts',
        ],
      });

      expect(result.type).toBe(ActivityType.BACKEND);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.scores).toBeDefined();
    });

    it('should classify test files correctly', () => {
      const result = classifierService.classify({
        files: [
          'src/user.service.spec.ts',
          'test/integration/auth.e2e-spec.ts',
        ],
        message: 'test: add unit tests for user service',
      });

      expect(result.type).toBe(ActivityType.TESTING);
    });

    it('should classify frontend files', () => {
      const result = classifierService.classify({
        files: [
          'src/components/UserProfile.tsx',
          'src/pages/Dashboard.vue',
          'src/styles/main.scss',
        ],
        message: 'feat: create user profile component',
      });

      expect(result.type).toBe(ActivityType.FRONTEND);
    });

    it('should classify DevOps files', () => {
      const result = classifierService.classify({
        files: [
          'Dockerfile',
          '.github/workflows/deploy.yml',
          'kubernetes/deployment.yaml',
        ],
        message: 'ci: update deployment pipeline',
      });

      expect(result.type).toBe(ActivityType.DEVOPS);
    });

    it('should use multi-factor scoring', () => {
      const result = classifierService.classify({
        aiSuggestion: ActivityType.BACKEND,
        files: ['src/api/endpoints.ts'],
        message: 'feat: add new REST endpoints',
        developerId: 'dev-1',
        projectId: 'proj-1',
      });

      expect(result.factors.ai).toBeGreaterThan(0);
      expect(result.factors.files).toBeGreaterThan(0);
      expect(result.factors.patterns).toBeGreaterThan(0);
      // History might be 0 if no learning data exists
    });

    it('should learn from activities', () => {
      classifierService.learnFromActivity(
        ActivityType.TESTING,
        'dev-test',
        'proj-test',
      );

      const patterns = classifierService.getHistoricalPatterns('dev-test', 'proj-test');
      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns[0].activityType).toBe(ActivityType.TESTING);
    });

    it('should clear historical data', () => {
      classifierService.clearHistory();
      const patterns = classifierService.getHistoricalPatterns('dev-test', 'proj-test');
      expect(patterns.length).toBe(0);
    });
  });

  describe('Token Counting', () => {
    const testText = 'This is a test message for token counting';

    it('should count tokens with available provider', async () => {
      const availableProviders = registry.getAvailableProviders();
      
      if (availableProviders.length > 0) {
        const provider = availableProviders[0];
        const tokenCount = await provider.countTokens(testText);
        
        expect(typeof tokenCount).toBe('number');
        expect(tokenCount).toBeGreaterThan(0);
        console.log(`Token count (${provider.name}):`, tokenCount);
      }
    });
  });

  describe('Cost Estimation', () => {
    const prompt = 'Analyze this commit and generate an activity description';
    const response = 'Backend development: Implemented user authentication system';

    it('should estimate costs for available providers', async () => {
      const availableProviders = registry.getAvailableProviders();
      
      for (const provider of availableProviders) {
        const estimate = await provider.estimateCost(prompt, response);
        
        expect(estimate).toHaveProperty('inputTokens');
        expect(estimate).toHaveProperty('outputTokens');
        expect(estimate).toHaveProperty('totalCost');
        expect(estimate).toHaveProperty('breakdown');
        
        expect(estimate.inputTokens).toBeGreaterThan(0);
        expect(estimate.outputTokens).toBeGreaterThan(0);
        expect(estimate.totalCost).toBeGreaterThanOrEqual(0);
        
        console.log(`\nCost estimate (${provider.name}):`);
        console.log(`  Input tokens: ${estimate.inputTokens}`);
        console.log(`  Output tokens: ${estimate.outputTokens}`);
        console.log(`  Total cost: $${estimate.totalCost.toFixed(6)}`);
      }
    });
  });

  describe('Provider Priority', () => {
    it('should have configured provider order', () => {
      const order = registry.getProviderOrder();
      
      expect(Array.isArray(order)).toBe(true);
      expect(order.length).toBeGreaterThan(0);
      
      console.log('Provider priority order:', order.join(' → '));
    });
  });

  describe('Integration Summary', () => {
    it('should print E2E test summary', () => {
      const allProviders = registry.getAllProviders();
      const availableProviders = registry.getAvailableProviders();
      const healthStatus = fallbackService.getProviderHealthStatus();
      
      console.log('\n========================================');
      console.log('Multi-Provider AI System E2E Summary');
      console.log('========================================');
      console.log(`Total providers: ${allProviders.length}`);
      console.log(`Available providers: ${availableProviders.length}`);
      console.log(`Fallback service: ${fallbackService.isAvailable() ? 'READY' : 'NOT READY'}`);
      console.log(`Activity classifier: OPERATIONAL`);
      console.log('\nProvider Health:');
      
      healthStatus.forEach(health => {
        console.log(`  ${health.provider}: ${health.state} (failures: ${health.failures})`);
      });
      
      console.log('========================================\n');
      
      expect(true).toBe(true);
    });
  });
});
