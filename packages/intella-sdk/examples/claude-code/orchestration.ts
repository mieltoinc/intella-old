/**
 * Multi-Agent Orchestration with Claude Code
 * 
 * This example demonstrates orchestrating multiple agents including Claude Code
 * for complex tasks that benefit from multiple AI perspectives.
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install @intella/sdk ai ai-sdk-provider-claude-code
 * 2. Install Claude Code CLI: npm install -g @anthropic-ai/claude-code
 * 3. Authenticate: claude login
 */

import { IntellaSDK } from '../../src/index';

async function main() {
  const sdk = new IntellaSDK();

  // Configure multiple agents
  sdk.configureAgent('claude', {
    model: 'sonnet',
  });

  sdk.configureAgent('intella-lite', {
    apiKey: process.env.OPENAI_API_KEY,
    model: 'gpt-4o-mini',
  });

  console.log('Orchestrating task across multiple agents...\n');

  // Sequential orchestration: Claude analyzes, then Intella Lite refines
  const sequentialResult = await sdk.orchestrateTask(
    {
      prompt: 'Analyze the pros and cons of microservices architecture, then create a summary.',
      systemPrompt: 'You are a software architecture expert.',
    },
    ['claude', 'intella-lite'],
    'sequential',
    {
      passResults: true, // Pass Claude's analysis to Intella Lite for summarization
    }
  );

  console.log('Sequential Orchestration Result:');
  console.log('='.repeat(50));
  console.log(sequentialResult.result);
  console.log('\nAgent Responses:');
  sequentialResult.agentResponses.forEach((agentResponse, index) => {
    console.log(`\n${index + 1}. ${agentResponse.agentType}:`);
    console.log(agentResponse.response.substring(0, 200) + '...');
  });

  console.log('\n\n' + '='.repeat(50) + '\n');

  // Parallel orchestration: Get multiple perspectives simultaneously
  const parallelResult = await sdk.orchestrateTask(
    'What are the key considerations when choosing a database for a new project?',
    ['claude', 'intella-lite'],
    'parallel',
    {
      combineStrategy: 'merge', // Combine all responses
    }
  );

  console.log('Parallel Orchestration Result:');
  console.log('='.repeat(50));
  console.log(parallelResult.result);
}

main().catch(console.error);

