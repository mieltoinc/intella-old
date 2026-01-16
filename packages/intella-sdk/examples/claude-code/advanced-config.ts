/**
 * Advanced Claude Code Agent Configuration
 * 
 * This example demonstrates advanced configuration options for the Claude Code agent,
 * including tool permissions, MCP servers, and custom settings.
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install @intella/sdk ai ai-sdk-provider-claude-code
 * 2. Install Claude Code CLI: npm install -g @anthropic-ai/claude-code
 * 3. Authenticate: claude login
 */

import { IntellaSDK } from '../../src/index';

async function main() {
  const sdk = new IntellaSDK();

  // Select and configure Claude agent with advanced options
  sdk.selectAgent('claude', {
    model: 'opus', // Most capable model
    
    // Tool permissions
    allowedTools: ['Read', 'Write', 'Edit'], // Only allow these tools
    disallowedTools: ['Bash'], // Explicitly disallow Bash
    
    // Permission mode
    permissionMode: 'default', // Options: 'default' | 'acceptEdits' | 'bypassPermissions' | 'plan'
    
    // MCP server configuration (optional)
    // mcpServers: {
    //   'my-server': {
    //     command: 'node',
    //     args: ['server.js'],
    //   },
    // },
    
    // Other options
    maxTurns: 10, // Maximum conversation turns
    cwd: process.cwd(), // Working directory
    verbose: true, // Enable debug logging
  });

  console.log('Claude agent configured with advanced settings\n');

  // Execute a task that might use tools
  const response = await sdk.executeTask({
    prompt: 'Read the package.json file and summarize the dependencies.',
    systemPrompt: 'You are a helpful coding assistant.',
  });

  console.log('Response:', response.text);
}

main().catch(console.error);

