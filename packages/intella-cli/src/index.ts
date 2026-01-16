#!/usr/bin/env bun

/**
 * Main entry point for Intella CLI
 */

import { createProgram } from './cli.js';
import { SessionManager } from './session-manager.js';
import { setupSignalHandlers, startDaemon, removeDaemonPid } from './daemon.js';
import { publishHeartbeat, closeRedisClient } from './redis-client.js';
import { getConfig } from './config.js';
import chalk from 'chalk';

let sessionManager: SessionManager | null = null;
let heartbeatInterval: NodeJS.Timeout | null = null;
let isRunning = false;

/**
 * Start the CLI application
 */
export async function start(daemon: boolean = false): Promise<void> {
  if (isRunning) {
    console.error('CLI is already running');
    return;
  }

  const config = getConfig();

  if (config.logLevel === 'verbose') {
    console.log(chalk.blue('Starting Intella CLI...'));
    console.log(chalk.gray(`Sandbox Dir: ${config.sandboxDir}`));
    console.log(chalk.gray(`Redis URL: ${config.redisUrl}`));
  }

  // Initialize session manager
  sessionManager = new SessionManager();

  // Setup signal handlers for graceful shutdown
  setupSignalHandlers(async () => {
    await shutdown();
  });

  // Auto-register session from environment variables if provided
  const sandboxId = process.env.SANDBOX_ID;
  const sessionId = process.env.SESSION_ID || 'default';
  if (sandboxId && sessionManager) {
    await sessionManager.registerSession(sandboxId, sessionId);
    if (config.logLevel === 'verbose') {
      console.log(chalk.green(`✓ Auto-registered session: ${sandboxId}:${sessionId}`));
    }
    // Start heartbeat for registered sandbox
    startHeartbeat(sandboxId);
  }

  if (daemon) {
    await startDaemon();
    if (config.logLevel === 'verbose') {
      console.log(chalk.green(`✓ Daemon started with PID: ${process.pid}`));
    }
  }

  isRunning = true;

  if (!daemon) {
    // In foreground mode, keep process alive
    console.log(chalk.blue('Intella CLI running in foreground mode. Press Ctrl+C to stop.'));
    
    // For now, we'll wait for manual session registration
    // In production, this would listen for registration commands via Redis
    process.stdin.resume();
  }
}

/**
 * Shutdown the CLI application
 */
async function shutdown(): Promise<void> {
  if (!isRunning) {
    return;
  }

  const config = getConfig();
  
  if (config.logLevel === 'verbose') {
    console.log(chalk.yellow('Shutting down Intella CLI...'));
  }

  // Stop heartbeat
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }

  // Stop all sessions
  if (sessionManager) {
    await sessionManager.stopAll();
    sessionManager = null;
  }

  // Close Redis connection
  await closeRedisClient();

  isRunning = false;
}

/**
 * Start heartbeat (requires sandboxId)
 */
function startHeartbeat(sandboxId: string): void {
  const config = getConfig();
  
  heartbeatInterval = setInterval(async () => {
    try {
      await publishHeartbeat(config.redisUrl, sandboxId);
    } catch (error) {
      console.error('Failed to send heartbeat:', error);
    }
  }, 30000); // Every 30 seconds
}

/**
 * Main function
 */
async function main(): Promise<void> {
  try {
    const program = createProgram();
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(chalk.red('Error:'), error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Run if this is the main module
if (import.meta.main) {
  main().catch((error) => {
    console.error(chalk.red('Fatal error:'), error);
    process.exit(1);
  });
}
