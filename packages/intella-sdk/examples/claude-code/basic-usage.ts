/**
 * Basic Claude Code Agent Usage
 * 
 * This example demonstrates basic usage of the Claude Code agent
 * through the Intella SDK.
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install @intella/sdk ai ai-sdk-provider-claude-code
 * 2. Install Claude Code CLI: npm install -g @anthropic-ai/claude-code
 * 3. Authenticate: claude login
 */

import { IntellaSDK } from '../../src/index';

async function main() {
  const sdk = new IntellaSDK();

  // Verify default agent before selection
  console.log('Default agent before selection:', sdk.getDefaultAgentType());
  console.log('Available agents:', sdk.listAgents());
  console.log('');

  // Select and configure Claude agent as default
  // Claude Code uses CLI authentication (claude login)
  sdk.selectAgent('claude', {
    model: 'sonnet', // Options: 'opus', 'sonnet', 'haiku'
    verbose: true, // Enable verbose logging to see Claude Code in action
  });

  // Verify agent selection
  console.log('Default agent after selection:', sdk.getDefaultAgentType());
  console.log('Claude agent config:', sdk.getAgentConfig('claude'));
  console.log('');

  // Execute a simple task (will use Claude as it's now the default)
  console.log('Executing task with Claude Code agent...\n');
  const response = await sdk.executeTask(
    'Write a brief explanation of quantum computing in 2-3 sentences.'
  );

  console.log('\n=== Response ===');
  console.log('Agent Type:', response.agentType);
  console.log('Response:', response.text);
  console.log('\n=== Metadata ===');
  console.log(JSON.stringify(response.metadata, null, 2));
  
  // Final verification
  if (response.agentType === 'claude') {
    console.log('\n✅ SUCCESS: Claude Code agent was used!');
  } else {
    console.log(`\n❌ WARNING: Expected 'claude' but got '${response.agentType}'`);
  }
}

main().catch(console.error);

