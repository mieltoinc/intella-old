import type {
  TaskRequest,
  OrchestrationRequest,
  OrchestrationResponse,
} from './types.js';
import { AgentManager } from './agent-manager.js';

/**
 * Orchestrator
 * Coordinates multiple agents for task execution
 */
export class Orchestrator {
  private agentManager: AgentManager;

  constructor(agentManager: AgentManager) {
    this.agentManager = agentManager;
  }

  /**
   * Execute orchestration with multiple agents
   */
  async orchestrate(request: OrchestrationRequest): Promise<OrchestrationResponse> {
    switch (request.strategy) {
      case 'sequential':
        return this.sequentialOrchestration(request);
      case 'parallel':
        return this.parallelOrchestration(request);
      case 'conditional':
        return this.conditionalOrchestration(request);
      default:
        throw new Error(`Unknown orchestration strategy: ${request.strategy}`);
    }
  }

  /**
   * Sequential orchestration: agents work in sequence, passing results
   */
  private async sequentialOrchestration(
    request: OrchestrationRequest
  ): Promise<OrchestrationResponse> {
    const { task, agents, options } = request;
    const agentResponses: OrchestrationResponse['agentResponses'] = [];
    let currentTask: TaskRequest = { ...task };
    let accumulatedResult = '';

    for (const agentType of agents) {
      const agent = this.agentManager.getAgent(agentType);
      
      // If passing results, include previous results in the prompt
      if (options?.passResults && accumulatedResult) {
        currentTask = {
          ...currentTask,
          prompt: `${currentTask.prompt}\n\nPrevious results:\n${accumulatedResult}`,
        };
      }

      const response = await agent.execute(currentTask);
      agentResponses.push({
        agentType,
        response: response.text,
        metadata: response.metadata,
      });

      accumulatedResult = response.text;
      
      // Update task for next iteration if passing results
      if (options?.passResults) {
        currentTask = {
          ...task,
          prompt: response.text,
        };
      }
    }

    return {
      result: accumulatedResult,
      agentResponses,
      strategy: 'sequential',
    };
  }

  /**
   * Parallel orchestration: agents work simultaneously, results combined
   */
  private async parallelOrchestration(
    request: OrchestrationRequest
  ): Promise<OrchestrationResponse> {
    const { task, agents, options } = request;

    // Execute all agents in parallel
    const responses = await Promise.all(
      agents.map(async (agentType) => {
        const agent = this.agentManager.getAgent(agentType);
        const response = await agent.execute(task);
        return {
          agentType,
          response: response.text,
          metadata: response.metadata,
        };
      })
    );

    // Combine results based on strategy
    const combineStrategy = options?.combineStrategy || 'merge';
    let result: string;

    switch (combineStrategy) {
      case 'merge':
        result = responses.map((r) => r.response).join('\n\n---\n\n');
        break;
      case 'first':
        result = responses[0]?.response || '';
        break;
      case 'best':
        // For now, just use the first response
        // This could be enhanced with ranking/scoring logic
        result = responses[0]?.response || '';
        break;
      default:
        result = responses.map((r) => r.response).join('\n\n---\n\n');
    }

    return {
      result,
      agentResponses: responses,
      strategy: 'parallel',
    };
  }

  /**
   * Conditional orchestration: route to agents based on task characteristics
   */
  private async conditionalOrchestration(
    request: OrchestrationRequest
  ): Promise<OrchestrationResponse> {
    const { task, agents, options } = request;

    // Use custom router if provided, otherwise use first agent
    const router = options?.router || (() => agents[0]);
    const selectedAgentType = router(task);

    if (!agents.includes(selectedAgentType)) {
      throw new Error(
        `Router selected agent ${selectedAgentType} which is not in the agents list`
      );
    }

    const agent = this.agentManager.getAgent(selectedAgentType);
    const response = await agent.execute(task);

    return {
      result: response.text,
      agentResponses: [
        {
          agentType: selectedAgentType,
          response: response.text,
          metadata: response.metadata,
        },
      ],
      strategy: 'conditional',
    };
  }

  /**
   * Register a custom orchestration strategy
   * This allows extending the orchestrator with custom strategies
   */
  async addCustomStrategy(
    name: string,
    strategy: (request: OrchestrationRequest) => Promise<OrchestrationResponse>
  ): Promise<void> {
    // Store custom strategies (implementation can be extended)
    // For now, this is a placeholder for future extensibility
    (this as any)[`${name}Orchestration`] = strategy;
  }
}

