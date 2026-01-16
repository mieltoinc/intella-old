import { BaseAgent } from './base-agent.js';
import type { AgentConfig } from '../types.js';
import type { LanguageModel } from 'ai';

/**
 * Codex Agent
 * Powered by Codex CLI provider
 */
export class CodexAgent extends BaseAgent {
  private modelInstance: LanguageModel | null = null;

  constructor(config: AgentConfig = {}) {
    super('codex', config);
  }

  /**
   * Get or create the language model instance
   * 
   * Supports Codex CLI provider options:
   * - reasoningEffort, approvalMode, sandboxMode, mcpServers, verbose, logger
   * - Can use OPENAI_API_KEY environment variable for authentication
   * See: https://ai-sdk.dev/providers/community-providers/codex-cli
   */
  async getModel(): Promise<LanguageModel> {
    if (!this.modelInstance) {
      // Dynamic import to handle optional peer dependency
      const { codexCli } = await import('ai-sdk-provider-codex-cli');
      
      // Codex CLI provider takes model ID as string parameter
      // Uses CLI authentication or OPENAI_API_KEY env var
      // Current models: 'gpt-5.2-codex', 'gpt-5.2', 'gpt-5.1-codex-max', 'gpt-5.1-codex-mini'
      const modelId = this.config.model || 'gpt-5.2-codex';
      
      // Check if per-model settings are provided
      const hasModelSettings =
        this.config.reasoningEffort !== undefined ||
        this.config.approvalMode !== undefined ||
        this.config.sandboxMode !== undefined ||
        this.config.mcpServers !== undefined ||
        this.config.verbose !== undefined ||
        this.config.logger !== undefined;

      if (hasModelSettings) {
        // Pass settings as second parameter
        // Using type assertion for flexibility with provider-specific types
        this.modelInstance = codexCli(modelId, {
          reasoningEffort: this.config.reasoningEffort as 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | undefined,
          approvalMode: this.config.approvalMode as 'untrusted' | 'on-failure' | 'on-request' | 'never' | undefined,
          sandboxMode: this.config.sandboxMode as 'read-only' | 'workspace-write' | 'danger-full-access' | undefined,
          mcpServers: this.config.mcpServers as any,
          verbose: this.config.verbose as boolean | undefined,
          logger: this.config.logger as any,
        } as any);
      } else {
        // Create model instance without additional settings
        this.modelInstance = codexCli(modelId);
      }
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

