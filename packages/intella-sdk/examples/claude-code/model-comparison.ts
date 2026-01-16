/**
 * Claude Code Model Comparison
 * 
 * This example demonstrates using different Claude models (Opus, Sonnet, Haiku)
 * to compare their responses to the same prompt.
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install @intella/sdk ai ai-sdk-provider-claude-code
 * 2. Install Claude Code CLI: npm install -g @anthropic-ai/claude-code
 * 3. Authenticate: claude login
 */

import { IntellaSDK } from '../../src/index';

async function main() {
  const sdk = new IntellaSDK();

  const prompt = 'Explain the concept of recursion in programming with a simple example.';
  const models = ['haiku', 'sonnet', 'opus'] as const;

  console.log('Comparing Claude models on the same prompt...\n');
  console.log('Prompt:', prompt);
  console.log('='.repeat(80) + '\n');

  for (const model of models) {
    console.log(`\n${model.toUpperCase()} Model:`);
    console.log('-'.repeat(80));

    // Select agent with specific model
    sdk.selectAgent('claude', { model });

    const startTime = Date.now();
    const response = await sdk.executeTask(prompt);
    const duration = Date.now() - startTime;

    console.log(response.text);
    console.log(`\nResponse time: ${duration}ms`);
    console.log(`Tokens: ${response.metadata?.usage?.totalTokens || 'N/A'}`);
    console.log('='.repeat(80));
  }

  console.log('\nComparison complete!');
  console.log('\nModel characteristics:');
  console.log('- Haiku: Fastest, good for simple tasks');
  console.log('- Sonnet: Balanced performance and capability');
  console.log('- Opus: Most capable, best for complex reasoning');
}

main().catch(console.error);

