/**
 * Daemon mode handler for background process management
 */

import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { getConfig } from './config.js';

/**
 * Get PID file path
 */
function getPidFilePath(): string {
  const config = getConfig();
  return join(config.sandboxDir, 'daemon.pid');
}

// /**
//  * Get log file path
//  */

// function getLogFilePath(): string {
//   const config = getConfig();
//   return join(config.sandboxDir, 'daemon.log');
// }

/**
 * Check if daemon is running
 */
export function isDaemonRunning(): boolean {
  const pidFile = getPidFilePath();
  
  if (!existsSync(pidFile)) {
    return false;
  }

  try {
    const pid = parseInt(readFileSync(pidFile, 'utf-8').trim(), 10);
    
    // Check if process is still running
    // On Unix systems, sending signal 0 checks if process exists
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      // Process doesn't exist, remove stale PID file
      unlinkSync(pidFile);
      return false;
    }
  } catch {
    return false;
  }
}

/**
 * Get daemon PID
 */
export function getDaemonPid(): number | null {
  const pidFile = getPidFilePath();
  
  if (!existsSync(pidFile)) {
    return null;
  }

  try {
    return parseInt(readFileSync(pidFile, 'utf-8').trim(), 10);
  } catch {
    return null;
  }
}

/**
 * Save daemon PID
 */
export function saveDaemonPid(pid: number): void {
  const pidFile = getPidFilePath();
  const config = getConfig();
  
  // Ensure sandbox directory exists
  if (!existsSync(config.sandboxDir)) {
    return;
  }

  writeFileSync(pidFile, String(pid), 'utf-8');
}

/**
 * Remove daemon PID file
 */
export function removeDaemonPid(): void {
  const pidFile = getPidFilePath();
  
  if (existsSync(pidFile)) {
    unlinkSync(pidFile);
  }
}

/**
 * Start daemon process
 */
export async function startDaemon(): Promise<void> {
  if (isDaemonRunning()) {
    throw new Error('Daemon is already running');
  }

  // Save current PID
  saveDaemonPid(process.pid);
}

/**
 * Stop daemon process
 */
export async function stopDaemon(): Promise<void> {
  const pid = getDaemonPid();
  
  if (!pid) {
    throw new Error('Daemon is not running');
  }

  try {
    // Send SIGTERM to daemon process
    process.kill(pid, 'SIGTERM');
    
    // Wait a bit for graceful shutdown
    await new Promise((resolve) => setTimeout(resolve, 1000));
    
    // If still running, force kill
    if (isDaemonRunning()) {
      process.kill(pid, 'SIGKILL');
    }
    
    removeDaemonPid();
  } catch (error) {
    if (error instanceof Error && error.message.includes('kill')) {
      // Process might already be dead
      removeDaemonPid();
    } else {
      throw error;
    }
  }
}

/**
 * Setup signal handlers for graceful shutdown
 */
export function setupSignalHandlers(onShutdown: () => Promise<void>): void {
  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    await onShutdown();
    removeDaemonPid();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
