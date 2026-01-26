import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';

/**
 * Options for text generation
 */
export interface GenerationOptions {
  temperature?: number;
  maxOutputTokens?: number;
  topP?: number;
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
 */
@Injectable()
export class GeminiService implements OnModuleInit {
  private readonly logger = new Logger(GeminiService.name);
  private genAI: GoogleGenerativeAI;
  private model: GenerativeModel;
  private modelName: string;
  private defaultConfig: any;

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
    options?: GenerationOptions,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Gemini AI is not configured');
    }

    try {
      this.logger.debug(`Generating text for prompt (${prompt.length} chars)`);

      const model = options 
        ? this.genAI.getGenerativeModel({
            model: this.modelName,
            generationConfig: { ...this.defaultConfig, ...options },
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
    options?: GenerationOptions,
  ): Promise<T> {
    const text = await this.generateText(prompt, options);
    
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
   * Get model name
   */
  getModelName(): string {
    return this.modelName;
  }
}
