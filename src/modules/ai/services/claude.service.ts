import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import {
  IAIProvider,
  GenerationOptions,
  CostEstimate,
} from '../interfaces/ai-provider.interface';

/**
 * Claude AI Service (Anthropic)
 * Implements IAIProvider interface for multi-provider support
 */
@Injectable()
export class ClaudeService implements IAIProvider, OnModuleInit {
  private readonly logger = new Logger(ClaudeService.name);
  private anthropic: Anthropic;
  private modelName: string;
  private apiKey: string | undefined;

  /**
   * Provider name
   */
  readonly name = 'claude';

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.apiKey = this.configService.get<string>('ai.claude.apiKey');

    if (!this.apiKey) {
      this.logger.warn(
        'ANTHROPIC_API_KEY is not configured. Claude AI features will be disabled.',
      );
      return;
    }

    this.anthropic = new Anthropic({
      apiKey: this.apiKey,
    });

    this.modelName =
      this.configService.get<string>('ai.claude.model') ||
      'claude-3-5-sonnet-20241022';

    this.logger.log(`Claude AI initialized with model: ${this.modelName}`);
  }

  /**
   * Check if Claude is configured and available
   */
  isAvailable(): boolean {
    return !!this.anthropic;
  }

  /**
   * Generate text from prompt
   */
  async generateText(
    prompt: string,
    options?: GenerationOptions,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Claude AI is not configured');
    }

    try {
      this.logger.debug(`Generating text for prompt (${prompt.length} chars)`);

      const message = await this.anthropic.messages.create({
        model: this.modelName,
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature ?? 1.0,
        top_p: options?.topP,
        stop_sequences: options?.stopSequences,
        system: options?.systemPrompt,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const text = message.content
        .filter((block) => block.type === 'text')
        .map((block: any) => block.text)
        .join('\n');

      this.logger.debug(`Generated text: ${text.length} chars`);
      return text;
    } catch (error) {
      this.logger.error(
        `Error generating text: ${error.message}`,
        error.stack,
      );
      throw new Error(`Failed to generate text with Claude: ${error.message}`);
    }
  }

  /**
   * Generate structured JSON output
   */
  async generateStructuredOutput<T>(
    prompt: string,
    schema?: any,
    options?: GenerationOptions,
  ): Promise<T> {
    // Append schema to prompt if provided
    const systemPrompt = options?.systemPrompt || '';
    const fullSystemPrompt = schema
      ? `${systemPrompt}\n\nRespond ONLY with valid JSON matching this schema:\n${JSON.stringify(schema)}\n\nDo not include any explanation or markdown formatting.`
      : systemPrompt;

    const text = await this.generateText(prompt, {
      ...options,
      systemPrompt: fullSystemPrompt,
    });

    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch =
        text.match(/```json\s*([\s\S]*?)\s*```/) ||
        text.match(/```\s*([\s\S]*?)\s*```/);

      const jsonText = jsonMatch ? jsonMatch[1] : text;
      return JSON.parse(jsonText.trim());
    } catch (error) {
      this.logger.error('Failed to parse JSON response', {
        text,
        error: error.message,
      });
      throw new Error('Claude AI response is not valid JSON');
    }
  }

  /**
   * Count tokens in text (approximate)
   * Claude uses different tokenization, rough estimation
   */
  async countTokens(text: string): Promise<number> {
    if (!this.isAvailable()) {
      // Rough estimation: ~3.5 characters per token for Claude
      return Math.ceil(text.length / 3.5);
    }

    try {
      // Claude doesn't have a direct token counting API
      // Use the same estimation as fallback
      return Math.ceil(text.length / 3.5);
    } catch (error) {
      this.logger.warn('Failed to count tokens, using estimation', error.message);
      return Math.ceil(text.length / 3.5);
    }
  }

  /**
   * Estimate cost for prompt and response
   * Claude 3.5 Sonnet: $3 per 1M input tokens, $15 per 1M output tokens
   * Claude 3 Haiku: $0.25 per 1M input tokens, $1.25 per 1M output tokens
   */
  async estimateCost(prompt: string, response?: string): Promise<CostEstimate> {
    const inputTokens = await this.countTokens(prompt);
    const outputTokens = response ? await this.countTokens(response) : 0;

    // Pricing based on model
    let inputCostPer1M: number;
    let outputCostPer1M: number;

    if (this.modelName.includes('haiku')) {
      inputCostPer1M = 0.25;
      outputCostPer1M = 1.25;
    } else if (this.modelName.includes('sonnet')) {
      inputCostPer1M = 3.0;
      outputCostPer1M = 15.0;
    } else {
      // Default to Sonnet pricing
      inputCostPer1M = 3.0;
      outputCostPer1M = 15.0;
    }

    const inputCost = (inputTokens / 1_000_000) * inputCostPer1M;
    const outputCost = (outputTokens / 1_000_000) * outputCostPer1M;
    const totalCost = inputCost + outputCost;

    return {
      inputTokens,
      outputTokens,
      totalCost,
      breakdown: {
        inputCost,
        outputCost,
      },
    };
  }

  /**
   * Get model name
   */
  getModelName(): string {
    return this.modelName;
  }
}
