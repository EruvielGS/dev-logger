import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { get_encoding } from 'tiktoken';
import {
  IAIProvider,
  GenerationOptions,
  CostEstimate,
} from '../interfaces/ai-provider.interface';

/**
 * OpenAI Service (GPT-4, GPT-3.5)
 * Implements IAIProvider interface for multi-provider support
 */
@Injectable()
export class OpenAIService implements IAIProvider, OnModuleInit {
  private readonly logger = new Logger(OpenAIService.name);
  private openai: OpenAI;
  private modelName: string;
  private apiKey: string | undefined;
  private encoding: any;

  /**
   * Provider name
   */
  readonly name = 'openai';

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    this.apiKey = this.configService.get<string>('ai.openai.apiKey');

    if (!this.apiKey) {
      this.logger.warn(
        'OPENAI_API_KEY is not configured. OpenAI features will be disabled.',
      );
      return;
    }

    this.openai = new OpenAI({
      apiKey: this.apiKey,
    });

    this.modelName =
      this.configService.get<string>('ai.openai.model') || 'gpt-4-turbo-preview';

    // Initialize tiktoken encoding
    try {
      this.encoding = get_encoding('cl100k_base'); // Used by GPT-4 and GPT-3.5-turbo
    } catch (error) {
      this.logger.warn('Failed to initialize tiktoken encoding', error.message);
    }

    this.logger.log(`OpenAI initialized with model: ${this.modelName}`);
  }

  /**
   * Check if OpenAI is configured and available
   */
  isAvailable(): boolean {
    return !!this.openai;
  }

  /**
   * Generate text from prompt
   */
  async generateText(
    prompt: string,
    options?: GenerationOptions,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('OpenAI is not configured');
    }

    try {
      this.logger.debug(`Generating text for prompt (${prompt.length} chars)`);

      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];

      if (options?.systemPrompt) {
        messages.push({
          role: 'system',
          content: options.systemPrompt,
        });
      }

      messages.push({
        role: 'user',
        content: prompt,
      });

      const completion = await this.openai.chat.completions.create({
        model: this.modelName,
        messages,
        max_tokens: options?.maxTokens,
        temperature: options?.temperature ?? 1.0,
        top_p: options?.topP,
        stop: options?.stopSequences,
      });

      const text = completion.choices[0]?.message?.content || '';

      this.logger.debug(`Generated text: ${text.length} chars`);
      return text;
    } catch (error) {
      this.logger.error(
        `Error generating text: ${error.message}`,
        error.stack,
      );
      throw new Error(`Failed to generate text with OpenAI: ${error.message}`);
    }
  }

  /**
   * Generate structured JSON output using function calling
   */
  async generateStructuredOutput<T>(
    prompt: string,
    schema?: any,
    options?: GenerationOptions,
  ): Promise<T> {
    if (!schema) {
      // Fallback to text parsing if no schema provided
      const text = await this.generateText(prompt, options);
      return this.parseJSON(text);
    }

    try {
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];

      if (options?.systemPrompt) {
        messages.push({
          role: 'system',
          content: options.systemPrompt,
        });
      }

      messages.push({
        role: 'user',
        content: prompt,
      });

      // Use function calling for structured output
      const completion = await this.openai.chat.completions.create({
        model: this.modelName,
        messages,
        functions: [
          {
            name: 'provide_structured_data',
            description: 'Provide the requested data in structured format',
            parameters: schema,
          },
        ],
        function_call: { name: 'provide_structured_data' },
        temperature: options?.temperature ?? 1.0,
        top_p: options?.topP,
      });

      const functionCall = completion.choices[0]?.message?.function_call;

      if (!functionCall || !functionCall.arguments) {
        throw new Error('No function call in response');
      }

      return JSON.parse(functionCall.arguments);
    } catch (error) {
      this.logger.error('Failed to generate structured output', {
        error: error.message,
      });
      throw new Error(
        `Failed to generate structured output with OpenAI: ${error.message}`,
      );
    }
  }

  /**
   * Count tokens in text using tiktoken
   */
  async countTokens(text: string): Promise<number> {
    if (!this.encoding) {
      // Rough estimation: ~4 characters per token
      return Math.ceil(text.length / 4);
    }

    try {
      const tokens = this.encoding.encode(text);
      return tokens.length;
    } catch (error) {
      this.logger.warn('Failed to count tokens, using estimation', error.message);
      return Math.ceil(text.length / 4);
    }
  }

  /**
   * Estimate cost for prompt and response
   * GPT-4: $10 per 1M input tokens, $30 per 1M output tokens
   * GPT-4 Turbo: $10 per 1M input tokens, $30 per 1M output tokens
   * GPT-3.5 Turbo: $0.50 per 1M input tokens, $1.50 per 1M output tokens
   */
  async estimateCost(prompt: string, response?: string): Promise<CostEstimate> {
    const inputTokens = await this.countTokens(prompt);
    const outputTokens = response ? await this.countTokens(response) : 0;

    // Pricing based on model
    let inputCostPer1M: number;
    let outputCostPer1M: number;

    if (this.modelName.includes('gpt-3.5')) {
      inputCostPer1M = 0.5;
      outputCostPer1M = 1.5;
    } else if (this.modelName.includes('gpt-4')) {
      inputCostPer1M = 10.0;
      outputCostPer1M = 30.0;
    } else {
      // Default to GPT-4 pricing
      inputCostPer1M = 10.0;
      outputCostPer1M = 30.0;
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
   * Parse JSON from text response
   */
  private parseJSON<T>(text: string): T {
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
      throw new Error('OpenAI response is not valid JSON');
    }
  }

  /**
   * Get model name
   */
  getModelName(): string {
    return this.modelName;
  }

  /**
   * Clean up resources
   */
  onModuleDestroy() {
    if (this.encoding) {
      try {
        this.encoding.free();
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  }
}
