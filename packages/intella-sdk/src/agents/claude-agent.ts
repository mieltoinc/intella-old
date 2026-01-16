import { BaseAgent } from './base-agent.js';
import type { AgentConfig } from '../types.js';
import type { LanguageModel } from 'ai';

import { claudeCode, createClaudeCode, McpServerConfig } from 'ai-sdk-provider-claude-code';


/**
 * Claude Agent
 * Powered by Claude Code provider
 */
export class ClaudeAgent extends BaseAgent {
  private modelInstance: LanguageModel | null = null;

  constructor(config: AgentConfig = {}) {
    super('claude', config);
  }

  /**
   * Get or create the language model instance
   * 
   * Supports Claude Code provider options:
   * - allowedTools, disallowedTools, mcpServers, permissionMode, maxTurns, cwd, verbose
   * See: https://ai-sdk.dev/providers/community-providers/claude-code
   */
  async getModel(): Promise<LanguageModel> {
    if (!this.modelInstance) {
      // Dynamic import to handle optional peer dependency

      // Claude Code provider takes model ID as string parameter
      // Uses CLI authentication (claude login) - API key not needed in code
      // Model shortcuts: 'opus', 'sonnet', 'haiku'
      const modelId = this.config.model || 'sonnet';

      // Check if custom provider options are provided
      const hasCustomOptions =
        this.config.allowedTools ||
        this.config.disallowedTools ||
        this.config.mcpServers ||
        this.config.permissionMode ||
        this.config.maxTurns ||
        this.config.cwd !== undefined ||
        this.config.verbose !== undefined;

      if (hasCustomOptions) {
        // Create custom provider instance with options
        const customProvider = createClaudeCode({
          defaultSettings: {
            allowedTools: this.config.allowedTools as string[] | undefined,
            disallowedTools: this.config.disallowedTools as string[] | undefined,
            mcpServers: this.config.mcpServers as Record<string, McpServerConfig> | undefined,
            permissionMode: this.config.permissionMode as 'default' | 'acceptEdits' | 'bypassPermissions' | 'plan' | undefined,
            maxTurns: this.config.maxTurns as number | undefined,
            cwd: this.config.cwd as string | undefined,
            verbose: this.config.verbose as boolean | undefined,
          }
        });
        this.modelInstance = customProvider(modelId);
      } else {
        // Use default provider instance
        this.modelInstance = claudeCode(modelId);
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

