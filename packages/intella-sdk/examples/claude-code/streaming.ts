/**
 * Streaming with Claude Code Agent
 * 
 * This example demonstrates how to stream responses from the Claude Code agent.
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install @intella/sdk ai ai-sdk-provider-claude-code
 * 2. Install Claude Code CLI: npm install -g @anthropic-ai/claude-code
 * 3. Authenticate: claude login
 */

import { IntellaSDK, extractCodeBlock } from '../../src/index';

async function main() {
  const sdk = new IntellaSDK();

  // Select and configure Claude agent
  sdk.selectAgent('opencode', {
    model: 'anthropic/claude-sonnet-4-5-20250929',
    cwd: process.cwd(),
    verbose: true,
    // maxTokens: 1000,
    // permissionMode: 'acceptEdits',
    // allowedTools: ['Read', 'Write', 'Edit', 'Bash'],
  });

  console.log('Streaming response from Claude Code agent...\n');

  let code = ''

  let chunks = []

  // Stream the response
  for await (const chunk of sdk.streamTask(
    'Write a python script to generate ascii art of a cat'
  )) {
    // Write each chunk as it arrives
    process.stdout.write(chunk.text);
    chunks.push(chunk.text);
    
    if (chunk.isDone) {
      console.log('\n\nStreaming complete!');
      console.log('Agent Type:', chunk.agentType);
    }
  }

  let response = chunks.join('');

  console.log('Response:', response);

  // Extract the code from the response

  const codeBlock = extractCodeBlock(response, 'python');
  if (!codeBlock) {
    throw new Error('No python code block found');
  }
  code = codeBlock.code;

  // Execute the code

  console.log('Code:', code);

  const sandbox = await sdk.initializeSandbox('e2b', {
    templateId: 'base',
  });
  const result = await sandbox.runCode(code, {
    language: 'python',
  });
  console.log('Result:', result);

}

main().catch(console.error);

