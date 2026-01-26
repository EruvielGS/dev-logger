import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { IAIProvider, GenerationOptions as IGenerationOptions, CostEstimate } from '../interfaces/ai-provider.interface';

/**
 * Gemini-specific options (extends base options)
 */
export interface GeminiGenerationOptions extends IGenerationOptions {
  topK?: number;
}

/**
 * Chat message
 */
export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

/**
 * Gemini AI Service
 * Implements IAIProvider interface for multi-provider support
 */
@Injectable()
export class GeminiService implements IAIProvider, OnModuleInit {
  private readonly logger = new Logger(GeminiService.name);
  private genAI: GoogleGenerativeAI;
  private model: GenerativeModel;
  private modelName: string;
  private defaultConfig: any;

  /**
   * Provider name
   */
  readonly name = 'gemini';

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>('ai.gemini.apiKey');

    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY is not configured. AI features will be disabled.');
      return;
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    this.modelName = this.configService.get<string>('ai.gemini.model') || 'gemini-1.5-flash';
    
    this.defaultConfig = {
      temperature: this.configService.get<number>('ai.gemini.temperature'),
      topP: this.configService.get<number>('ai.gemini.topP'),
      topK: this.configService.get<number>('ai.gemini.topK'),
      maxOutputTokens: this.configService.get<number>('ai.gemini.maxOutputTokens'),
    };

    this.model = this.genAI.getGenerativeModel({
      model: this.modelName,
      generationConfig: this.defaultConfig,
      safetySettings: this.configService.get('ai.gemini.safetySettings'),
    });

    this.logger.log(`Gemini AI initialized with model: ${this.modelName}`);
  }

  /**
   * Check if Gemini is configured and available
   */
  isAvailable(): boolean {
    return !!this.model;
  }

  /**
   * Generate text from prompt
   */
  async generateText(
    prompt: string,
    options?: IGenerationOptions,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Gemini AI is not configured');
    }

    try {
      this.logger.debug(`Generating text for prompt (${prompt.length} chars)`);

      const geminiOptions = this.convertOptions(options);
      const model = options 
        ? this.genAI.getGenerativeModel({
            model: this.modelName,
            generationConfig: { ...this.defaultConfig, ...geminiOptions },
          })
        : this.model;

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      this.logger.debug(`Generated text: ${text.length} chars`);
      return text;
    } catch (error) {
      this.logger.error(`Error generating text: ${error.message}`, error.stack);
      throw new Error(`Failed to generate text: ${error.message}`);
    }
  }

  /**
   * Generate structured JSON output
   */
  async generateStructuredOutput<T>(
    prompt: string,
    schema?: any,
    options?: IGenerationOptions,
  ): Promise<T> {
    // Append schema to prompt if provided
    const fullPrompt = schema 
      ? `${prompt}\n\nRespond with JSON matching this schema:\n${JSON.stringify(schema)}`
      : prompt;

    const text = await this.generateText(fullPrompt, options);
    
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || 
                       text.match(/```\s*([\s\S]*?)\s*```/);
      
      const jsonText = jsonMatch ? jsonMatch[1] : text;
      return JSON.parse(jsonText.trim());
    } catch (error) {
      this.logger.error('Failed to parse JSON response', { text, error: error.message });
      throw new Error('AI response is not valid JSON');
    }
  }

  /**
   * Chat with conversation history
   */
  async chat(messages: ChatMessage[]): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Gemini AI is not configured');
    }

    try {
      this.logger.debug(`Starting chat with ${messages.length} messages`);

      const history = messages.slice(0, -1).map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      }));

      const lastMessage = messages[messages.length - 1];

      const chat = this.model.startChat({
        history: history as any,
      });

      const result = await chat.sendMessage(lastMessage.content);
      const response = result.response;
      const text = response.text();

      this.logger.debug('Chat response generated successfully');
      return text;
    } catch (error) {
      this.logger.error(`Error in chat: ${error.message}`, error.stack);
      throw new Error(`Failed to generate chat response: ${error.message}`);
    }
  }

  /**
   * Count tokens in text (approximate)
   */
  async countTokens(text: string): Promise<number> {
    if (!this.isAvailable()) {
      // Rough estimation: ~4 characters per token
      return Math.ceil(text.length / 4);
    }

    try {
      const result = await this.model.countTokens(text);
      return result.totalTokens;
    } catch (error) {
      this.logger.warn('Failed to count tokens, using estimation', error.message);
      return Math.ceil(text.length / 4);
    }
  }

  /**
   * Estimate cost for prompt and response
   * Gemini 1.5 Flash: ~$0.075 per 1M input tokens, $0.30 per 1M output tokens
   */
  async estimateCost(prompt: string, response?: string): Promise<CostEstimate> {
    const inputTokens = await this.countTokens(prompt);
    const outputTokens = response ? await this.countTokens(response) : 0;

    // Pricing for gemini-1.5-flash (as of 2024)
    const inputCostPer1M = 0.075;
    const outputCostPer1M = 0.30;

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
   * Convert interface options to Gemini-specific options
   */
  private convertOptions(options?: IGenerationOptions): any {
    if (!options) return {};

    return {
      temperature: options.temperature,
      maxOutputTokens: options.maxTokens,
      topP: options.topP,
      stopSequences: options.stopSequences,
    };
  }

  /**
   * Get model name
   */
  getModelName(): string {
    return this.modelName;
  }
}
