import { BaseAgent } from './base-agent.js';
import type { AgentConfig } from '../types.js';
import type { LanguageModel } from 'ai';
import { opencode } from 'ai-sdk-provider-opencode-sdk';

/**
 * OpenCode Agent
 * Powered by OpenCode SDK provider
 */
export class OpenCodeAgent extends BaseAgent {
  private modelInstance: LanguageModel | null = null;

  constructor(config: AgentConfig = {}) {
    super('opencode', config);
  }

  /**
   * Get or create the language model instance
   */
  async getModel(): Promise<LanguageModel> {
    if (!this.modelInstance) {
      // Dynamic import to handle optional peer dependency

      
      // OpenCode provider takes model ID as string parameter
      // Uses CLI authentication (opencode login) - API key not needed in code
      // Model format: 'provider/model-id' (e.g., 'anthropic/claude-sonnet-4-5-20250929')
      const modelId = this.config.model || 'anthropic/claude-sonnet-4-5-20250929';
      
      // Create model instance directly
      this.modelInstance = opencode(modelId);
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

