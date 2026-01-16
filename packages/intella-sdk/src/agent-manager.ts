import type { AgentType, AgentConfig, IAgent } from './types.js';
import { IntellaLiteAgent } from './agents/intella-lite-agent.js';
import { ClaudeAgent } from './agents/claude-agent.js';
import { CodexAgent } from './agents/codex-agent.js';
import { OpenCodeAgent } from './agents/opencode-agent.js';

/**
 * Agent Manager
 * Manages agent instances and configurations
 */
export class AgentManager {
  private agents: Map<AgentType, IAgent> = new Map();
  private defaultAgentType: AgentType = 'intella-lite';

  constructor() {
    // Initialize default agents
    this.registerAgent('intella-lite', new IntellaLiteAgent());
    this.registerAgent('claude', new ClaudeAgent());
    this.registerAgent('codex', new CodexAgent());
    this.registerAgent('opencode', new OpenCodeAgent());
  }

  /**
   * Register or update an agent instance
   */
  registerAgent(type: AgentType, agent: IAgent): void {
    if (agent.type !== type) {
      throw new Error(`Agent type mismatch: expected ${type}, got ${agent.type}`);
    }
    this.agents.set(type, agent);
  }

  /**
   * Get an agent instance
   */
  getAgent(type?: AgentType): IAgent {
    const agentType = type || this.defaultAgentType;
    const agent = this.agents.get(agentType);
    
    if (!agent) {
      throw new Error(`Agent ${agentType} is not registered`);
    }
    
    return agent;
  }

  /**
   * List all available agents
   */
  listAgents(): AgentType[] {
    return Array.from(this.agents.keys());
  }

  /**
   * Check if an agent is registered
   */
  hasAgent(type: AgentType): boolean {
    return this.agents.has(type);
  }

  /**
   * Update agent configuration
   */
  updateConfig(type: AgentType, config: AgentConfig): void {
    const agent = this.getAgent(type);
    agent.configure(config);
  }

  /**
   * Get agent configuration
   */
  getConfig(type: AgentType): AgentConfig {
    const agent = this.getAgent(type);
    return agent.getConfig();
  }

  /**
   * Set the default agent type
   */
  setDefaultAgent(type: AgentType): void {
    if (!this.agents.has(type)) {
      throw new Error(`Agent ${type} is not registered`);
    }
    this.defaultAgentType = type;
  }

  /**
   * Get the default agent type
   */
  getDefaultAgentType(): AgentType {
    return this.defaultAgentType;
  }

  /**
   * Remove an agent (cannot remove default agent)
   */
  removeAgent(type: AgentType): void {
    if (type === this.defaultAgentType) {
      throw new Error('Cannot remove the default agent');
    }
    this.agents.delete(type);
  }
}

