/**
 * Example: E2B Template with Intella CLI Agent Execution
 * 
 * This example demonstrates how to:
 * 1. Create a sandbox using the updated E2B template (with intella-cli)
 * 2. Start intella-cli in the sandbox to listen for commands
 * 3. Register a session with the CLI
 * 4. Publish an agent command to Redis stream
 * 5. Receive and display streaming agent responses
 * 
 * Prerequisites:
 * - Build the template first: pnpm run template:build:dev
 * - Set E2B_API_KEY environment variable
 * - Set REDIS_URL environment variable (default: redis://localhost:6379)
 * - Set agent API keys (e.g., ANTHROPIC_API_KEY for Claude)
 */

import { IntellaSDK } from '../../src/index.js';
import { createClient } from 'redis';
import 'dotenv/config';

/**
 * Publish a command to Redis stream
 */
async function publishCommand(
  redisUrl: string,
  sandboxId: string,
  command: {
    id: string;
    type: string;
    prompt?: string;
    agentType?: string;
    timestamp: number;
  }
): Promise<void> {
  const client = createClient({ url: redisUrl });
  await client.connect();

  try {
    const streamKey = `sandbox:${sandboxId}:commands`;
    await client.xAdd(streamKey, '*', {
      id: command.id,
      type: command.type,
      prompt: command.prompt || '',
      agentType: command.agentType || '',
      timestamp: String(command.timestamp),
    });
    console.log(`✅ Published command ${command.id} to ${streamKey}`);
  } finally {
    await client.quit();
  }
}

/**
 * Read results from Redis stream
 */
async function* readResults(
  redisUrl: string,
  sandboxId: string,
  commandId: string
): AsyncGenerator<{ chunk?: string; isDone: boolean; type: string; error?: string }, void, unknown> {
  const client = createClient({ url: redisUrl });
  await client.connect();

  try {
    const streamKey = `sandbox:${sandboxId}:results`;
    const groupName = 'example-consumers';
    const consumerName = `consumer-${Date.now()}`;

    // Create consumer group
    try {
      await client.xGroupCreate(streamKey, groupName, '0', { MKSTREAM: true });
    } catch (error: any) {
      // Ignore BUSYGROUP error (group already exists)
      if (!error?.message?.includes('BUSYGROUP')) {
        throw error;
      }
    }

    let lastId = '0';
    const startTime = Date.now();
    const maxWaitTime = 5 * 60 * 1000; // 5 minutes

    while (Date.now() - startTime < maxWaitTime) {
      const messages = await client.xReadGroup(
        groupName,
        consumerName,
        [
          {
            key: streamKey,
            id: lastId === '0' ? '>' : lastId,
          },
        ],
        {
          COUNT: 100,
          BLOCK: 1000,
        }
      );

      if (messages && Array.isArray(messages) && messages.length > 0) {
        const streamData = messages[0];
        if (streamData.messages && streamData.messages.length > 0) {
          for (const message of streamData.messages) {
            const msg = message.message;
            
            // Only process messages for our command
            if (msg.commandId === commandId) {
              // ACK the message
              await client.xAck(streamKey, groupName, message.id);
              
              if (msg.type === 'stream-chunk') {
                yield {
                  chunk: msg.chunk as string,
                  isDone: msg.isDone === 'true',
                  type: 'stream-chunk',
                };
              } else if (msg.type === 'success' || msg.type === 'error') {
                if (msg.type === 'error') {
                  yield {
                    isDone: true,
                    type: 'error',
                    error: msg.error as string,
                  };
                } else {
                  // Final result
                  const result = msg.result ? JSON.parse(msg.result as string) : null;
                  yield {
                    chunk: result?.stdout || '',
                    isDone: true,
                    type: 'final',
                  };
                }
              }
            }
            
            lastId = message.id;
          }
        }
      }
    }
  } finally {
    await client.quit();
  }
}

async function main() {
  const sessionId = `session-${Date.now()}`;
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

  console.log('🚀 Starting E2B CLI Agent Execution Example\n');
  console.log(`Session ID: ${sessionId}`);
  console.log(`Redis URL: ${redisUrl}\n`);

  const sdk = new IntellaSDK();

  try {
    // Step 1: Initialize sandbox with updated template
    console.log('📦 Step 1: Initializing sandbox with template...');
    
    const templateAlias = process.env.E2B_TEMPLATE_ALIAS || 'intella-sdk-dev';
    
    // Note: We'll get sandboxId after creation, so we'll set it via a command later
    await sdk.initializeSandbox('e2b', {
      templateId: templateAlias,
      env: {
        // Redis URL for CLI communication
        REDIS_URL: redisUrl,
        // Agent API keys
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
        // User/session identifiers
        USER_ID: 'example-user',
        SESSION_ID: sessionId,
      },
    });

    const sandbox = sdk.getActiveSandbox();
    if (!sandbox) {
      throw new Error('Failed to initialize sandbox');
    }

    const sandboxId = sandbox.getSandboxId();
    console.log(`✅ Sandbox initialized: ${sandboxId}\n`);

    // Set SANDBOX_ID in the sandbox environment for CLI to use
    await sdk.executeInSandbox(
      `export SANDBOX_ID=${sandboxId} && export SESSION_ID=${sessionId}`,
      { timeout: 5000 }
    );

    // Step 2: Start intella-cli in the sandbox
    console.log('🔧 Step 2: Starting intella-cli in sandbox...');
    
    // Start CLI in background (daemon mode)
    // The CLI will auto-register the session from SANDBOX_ID and SESSION_ID env vars
    const cliStartResult = await sdk.executeInSandbox(
      'intella-cli start --daemon',
      { 
        timeout: 10000,
        env: {
          SANDBOX_ID: sandboxId!,
          SESSION_ID: sessionId,
        }
      }
    );
    
    if (cliStartResult.result.exitCode !== 0) {
      console.warn('⚠️  CLI start command returned non-zero exit code:', cliStartResult.result.stderr);
      console.log('CLI stdout:', cliStartResult.result.stdout);
    }
    
    // Wait a bit for CLI to start and register session
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    console.log('✅ CLI started and session registered\n');

    // Step 3: Publish agent command
    console.log('📤 Step 3: Publishing agent command...');
    
    const commandId = `cmd-${Date.now()}`;
    const command = {
      id: commandId,
      type: 'agent',
      prompt: 'Write a Python function that calculates the factorial of a number. Then explain how it works in simple terms.',
      agentType: 'claude',
      timestamp: Date.now(),
    };

    await publishCommand(redisUrl, sandboxId!, command);
    console.log(`✅ Command published: ${commandId}\n`);

    // Step 4: Listen for stream responses
    console.log('📥 Step 4: Listening for stream responses...\n');
    console.log('Agent Response:\n');
    console.log('─'.repeat(60));

    let receivedFinal = false;
    let fullResponse = '';

    for await (const result of readResults(redisUrl, sandboxId!, commandId)) {
      if (result.type === 'stream-chunk' && result.chunk) {
        process.stdout.write(result.chunk);
        fullResponse += result.chunk;
        
        if (result.isDone) {
          receivedFinal = true;
          break;
        }
      } else if (result.type === 'error') {
        console.error(`\n❌ Error: ${result.error}`);
        receivedFinal = true;
        break;
      } else if (result.type === 'final') {
        if (result.chunk && result.chunk !== fullResponse) {
          // Print any remaining text
          process.stdout.write(result.chunk.slice(fullResponse.length));
        }
        receivedFinal = true;
        break;
      }
    }

    console.log('\n' + '─'.repeat(60));
    console.log('\n✅ Response received\n');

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
