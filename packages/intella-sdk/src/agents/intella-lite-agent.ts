import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import { BaseAgent } from './base-agent.js';
import type { AgentConfig } from '../types.js';

/**
 * Intella Lite Agent
 * Lightweight default agent using OpenAI-compatible interface
 * This is a separate implementation from Mielto
 */
export class IntellaLiteAgent extends BaseAgent {
  private modelInstance: LanguageModel | null = null;

  constructor(config: AgentConfig = {}) {
    super('intella-lite', config);
  }

  /**
   * Get or create the language model instance
   */
  getModel(): LanguageModel {
    if (!this.modelInstance) {
      // Use OpenAI provider as base for Intella Lite
      // Default to a lightweight model if not specified
      const modelId = this.config.model || 'gpt-4o-mini';
      
      const apiKey = this.config.apiKey || process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error(
          'OpenAI API key is required for Intella Lite agent. Set OPENAI_API_KEY environment variable or provide apiKey in config.'
        );
      }
      
      const provider = createOpenAI({
        apiKey,
        baseURL: this.config.baseURL || process.env.OPENAI_BASE_URL,
        headers: this.config.headers,
      });

      this.modelInstance = provider.chat(modelId);
    }

    return this.modelInstance;
  }

  /**
   * Override configure to reset model instance when config changes
   */
  configure(config: AgentConfig): void {
    super.configure(config);
    // Reset model instance so it's recreated with new config
    this.modelInstance = null;
  }
}

