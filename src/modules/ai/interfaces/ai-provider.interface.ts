/**
 * Options for AI text generation
 */
export interface GenerationOptions {
  /**
   * Maximum tokens to generate
   */
  maxTokens?: number;

  /**
   * Temperature for randomness (0-1)
   */
  temperature?: number;

  /**
   * Top-p sampling
   */
  topP?: number;

  /**
   * Stop sequences
   */
  stopSequences?: string[];

  /**
   * System prompt (if supported)
   */
  systemPrompt?: string;
}

/**
 * Cost estimate for AI operation
 */
export interface CostEstimate {
  /**
   * Input tokens count
   */
  inputTokens: number;

  /**
   * Output tokens count
   */
  outputTokens: number;

  /**
   * Total cost in USD
   */
  totalCost: number;

  /**
   * Cost breakdown
   */
  breakdown: {
    inputCost: number;
    outputCost: number;
  };
}

/**
 * AI Provider interface - all AI services must implement this
 */
export interface IAIProvider {
  /**
   * Provider name (e.g., 'gemini', 'claude', 'openai')
   */
  readonly name: string;

  /**
   * Check if provider is available and configured
   */
  isAvailable(): boolean;

  /**
   * Generate unstructured text
   */
  generateText(prompt: string, options?: GenerationOptions): Promise<string>;

  /**
   * Generate structured output matching a schema
   */
  generateStructuredOutput<T>(
    prompt: string,
    schema: any,
    options?: GenerationOptions,
  ): Promise<T>;

  /**
   * Estimate cost for a prompt + response
   */
  estimateCost(prompt: string, response?: string): Promise<CostEstimate>;

  /**
   * Count tokens in text
   */
  countTokens(text: string): Promise<number>;
}
