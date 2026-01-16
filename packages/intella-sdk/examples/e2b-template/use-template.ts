/**
 * Example: Using E2B Template with Intella SDK
 * 
 * This example demonstrates how to:
 * 1. Start a sandbox using the built E2B template
 * 2. Run an agent in the sandbox
 * 3. Stream agent responses
 * 4. Publish chunks to a stream (using callback pattern)
 * 
 * Prerequisites:
 * - Build the template first: pnpm run template:build:dev or pnpm run template:build:prod
 * - Set E2B_API_KEY environment variable
 * - Set agent API keys (e.g., ANTHROPIC_API_KEY for Claude)
 */

import { IntellaSDK } from '../../src/index.js';
import type { AgentType } from '../../src/types.js';
import 'dotenv/config';

/**
 * Example callback for publishing chunks to a stream
 * In a real application, this would publish to Redis, WebSocket, etc.
 */
async function publishChunk(
  sessionId: string,
  chunk: {
    text: string;
    isDone: boolean;
    agentType: AgentType;
  }
): Promise<void> {
  // Example: Publish to Redis stream
  // In your app, you would use your actual publishChunk implementation
  // from apps/intella-app/src/integrations/redis/client.ts
  
  console.log(`[Stream] Session: ${sessionId}, Chunk: "${chunk.text.substring(0, 50)}...", Done: ${chunk.isDone}`);
  
  // Example Redis publishing (uncomment and configure if you have Redis):
  // const { publishChunk } = await import('@/integrations/redis/client');
  // await publishChunk(sessionId, {
  //   chunkId: generateId(),
  //   chunk: chunk.text,
  //   segmentId: segmentId,
  //   isDone: chunk.isDone,
  //   type: 'text-delta',
  //   senderType: 'assistant',
  //   timestamp: Date.now(),
  // });
}

async function main() {
  const sessionId = `session-${Date.now()}`;
  const userId = 'user-123';
  
  console.log('🚀 Starting E2B Template with Intella SDK Example\n');
  console.log(`Session ID: ${sessionId}`);
  console.log(`User ID: ${userId}\n`);

  const sdk = new IntellaSDK();

  try {
    // Step 1: Initialize sandbox using the built template
    console.log('📦 Step 1: Initializing sandbox with template...');
    
    // Use the template alias you built (e.g., 'intella-sdk-dev' or 'intella-sdk')
    const templateAlias = process.env.E2B_TEMPLATE_ALIAS || 'intella-sdk-dev';
    
    await sdk.initializeSandbox('e2b', {
      templateId: templateAlias,
      // Pass user-specific environment variables at runtime
      // This allows each user to have their own API keys
      env: {
        // Agent API keys (user-specific)
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
        // Redis URL for streaming (if needed)
        REDIS_URL: process.env.REDIS_URL || '',
        // User/session identifiers
        USER_ID: userId,
        SESSION_ID: sessionId,
      },
    });

    const sandbox = sdk.getActiveSandbox();
    if (!sandbox) {
      throw new Error('Failed to initialize sandbox');
    }

    const sandboxId = sandbox.getSandboxId();
    console.log(`✅ Sandbox initialized: ${sandboxId}\n`);

    // Step 2: Configure agent
    console.log('🤖 Step 2: Configuring agent...');
    sdk.selectAgent('claude', {
      model: 'sonnet', // or 'haiku', 'opus'
      temperature: 0.7,
    });
    console.log('✅ Agent configured (Claude Sonnet)\n');

    // Step 3: Execute task and stream responses
    console.log('💬 Step 3: Executing task and streaming responses...\n');
    
    const taskPrompt = `Write a Python function that calculates the factorial of a number.
Then explain how it works in simple terms.`;

    let fullResponse = '';
    
    // Stream the agent response
    for await (const chunk of sdk.streamTask({
      prompt: taskPrompt,
      systemPrompt: 'You are a helpful coding assistant. Provide clear explanations.',
    })) {
      fullResponse += chunk.text;

      // Publish chunk to stream
      await publishChunk(sessionId, {
        text: chunk.text,
        isDone: chunk.isDone,
        agentType: chunk.agentType,
      });

      // Print to console for demo
      process.stdout.write(chunk.text);
    }

    console.log('\n\n✅ Task completed\n');

    // Step 4: Optionally execute code in sandbox
    console.log('⚡ Step 4: Executing code in sandbox (optional)...');
    
    // Example: Run a simple Python command
    const result = await sdk.executeInSandbox('python3 --version', {
      timeout: 5000,
    });
    
    console.log(`Python version: ${result.result.stdout.trim()}`);
    console.log('✅ Code execution completed\n');

    // Step 5: Get sandbox info
    console.log('📊 Step 5: Sandbox information...');
    const info = await sandbox.getInfo();
    console.log(`Sandbox ID: ${info.sandboxId}`);
    console.log(`Provider: ${info.provider}`);
    console.log(`Running: ${info.isRunning}`);
    console.log(`Created: ${info.createdAt ? new Date(info.createdAt).toISOString() : 'N/A'}\n`);

    console.log('✅ Example completed successfully!');

  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  } finally {
    // Cleanup: Close sandbox
    console.log('\n🧹 Cleaning up...');
    try {
      await sdk.closeSandbox();
      console.log('✅ Sandbox closed');
    } catch (error) {
      console.warn('⚠️  Warning: Error closing sandbox:', error);
    }
  }
}

// Run the example
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
