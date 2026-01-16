/**
 * Basic Sandbox Usage Example
 * 
 * This example demonstrates how to use the sandbox functionality
 * with E2B, Daytona, and Modal providers.
 * 
 * Prerequisites:
 * - For E2B: Set E2B_API_KEY environment variable
 * - For Daytona: Set DAYTONA_API_KEY and DAYTONA_API_URL environment variables
 * - For Modal: Set MODAL_TOKEN_ID and MODAL_TOKEN_SECRET environment variables
 */

import { IntellaSDK } from '../../src/index.js';
import 'dotenv/config';

async function main() {
  const sdk = new IntellaSDK();

  console.log('Available sandbox providers:', sdk.listSandboxProviders());

  try {
    // Example 1: Using E2B Sandbox
    console.log('\n=== E2B Sandbox Example ===');
    
    await sdk.initializeSandbox('e2b', {
      templateId: 'base', // Use 'base' template or your custom template ID
      env: {
        NODE_ENV: 'development',
      },
    });

    console.log('E2B Sandbox initialized');

    // Execute a command
    const result = await sdk.executeInSandbox('echo "Hello from E2B Sandbox!"');
    console.log('Command result:', result.result.stdout);
    console.log('Exit code:', result.result.exitCode);

    // Write a file
    const sandbox = sdk.getActiveSandbox();
    if (sandbox) {
      await sandbox.writeFile('/tmp/test.txt', 'Hello, World!');
      const content = await sandbox.readFile('/tmp/test.txt');
      console.log('File content:', content);
    }

    // Close the sandbox
    await sdk.closeSandbox();
    console.log('E2B Sandbox closed');

  } catch (error) {
    console.error('E2B Error:', error);
  }

  try {
    // Example 2: Using Daytona Sandbox
    console.log('\n=== Daytona Sandbox Example ===');
    
    await sdk.initializeSandbox('daytona', {
      templateId: 'default', // Workspace template ID
      baseURL: process.env.DAYTONA_API_URL || 'http://localhost:3000',
      env: {
        NODE_ENV: 'development',
      },
    });

    console.log('Daytona Sandbox initialized');

    // Execute a command
    const result = await sdk.executeInSandbox('echo "Hello from Daytona Sandbox!"');
    console.log('Command result:', result.result.stdout);
    console.log('Exit code:', result.result.exitCode);

    // Get sandbox status
    const sandbox = sdk.getActiveSandbox();
    if (sandbox) {
      const status = await sandbox.getStatus();
      console.log('Sandbox status:', status);
      
      // Get detailed sandbox information
      const info = await sandbox.getInfo();
      console.log('Sandbox info:', {
        sandboxId: info.sandboxId,
        provider: info.provider,
        isRunning: info.isRunning,
        isInitialized: info.isInitialized,
      });
    }

    // Close the sandbox
    await sdk.closeSandbox();
    console.log('Daytona Sandbox closed');

  } catch (error) {
    console.error('Daytona Error:', error);
  }

  // Example 3: Execute task with sandbox
  console.log('\n=== Task Execution with Sandbox ===');
  
  try {
    await sdk.initializeSandbox('e2b', {
      templateId: 'base',
    });

    // Configure an agent
    sdk.selectAgent('claude', {
      model: 'sonnet',
    });

    // Execute a task and then run it in sandbox
    const combinedResult = await sdk.executeTaskInSandbox(
      'Write a simple Python script that prints "Hello, World!"',
      'python3 /tmp/script.py',
      'claude',
      {
        cwd: '/tmp',
      }
    );

    console.log('Agent response:', combinedResult.agentResponse.text);
    console.log('Sandbox execution:', combinedResult.sandboxResult.result.stdout);

    await sdk.closeSandbox();
  } catch (error) {
    console.error('Combined execution error:', error);
  }

  // Example 4: Connecting to existing sandbox and getting info
  console.log('\n=== Connecting to Existing Sandbox ===');
  
  try {
    // First, create a sandbox and get its ID
    await sdk.initializeSandbox('e2b', {
      templateId: 'base',
    });
    
    const initialSandbox = sdk.getActiveSandbox();
    if (initialSandbox) {
      const sandboxId = initialSandbox.getSandboxId();
      console.log('Created sandbox ID:', sandboxId);
      
      // Get info for the active sandbox
      const info = await initialSandbox.getInfo();
      console.log('Sandbox info:', {
        sandboxId: info.sandboxId,
        provider: info.provider,
        isRunning: info.isRunning,
        createdAt: info.createdAt,
      });
      
      await sdk.closeSandbox();
      
      // Now connect to the same sandbox (if it still exists)
      // Note: E2B sandboxes are ephemeral, so this may not work
      // This example is more useful for Modal and Daytona
      try {
        await sdk.initializeSandbox('e2b', {
          fromSandboxId: sandboxId || '',
        });
        console.log('Reconnected to existing sandbox');
        await sdk.closeSandbox();
      } catch (reconnectError) {
        console.log('Could not reconnect (sandbox may have expired):', reconnectError);
      }
    }
  } catch (error) {
    console.error('Existing sandbox example error:', error);
  }
}

main().catch(console.error);

