/**
 * CLI argument parser and command handlers using Commander
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { getConfig, updateConfig } from './config.js';
import { isDaemonRunning, stopDaemon, getDaemonPid } from './daemon.js';

/**
 * Create and configure the CLI program
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name('intella-cli')
    .description('Intella CLI - Local remote sandbox for executing code and managing files')
    .version('0.1.0');

  // Start command
  program
    .command('start')
    .description('Start CLI (daemon or foreground)')
    .option('--daemon', 'Run as background daemon')
    .option('--verbose', 'Enable verbose logging')
    .action(async (options) => {
      await handleStart(options);
    });

  // Stop command
  program
    .command('stop')
    .description('Stop daemon')
    .action(async () => {
      await handleStop();
    });

  // Status command
  program
    .command('status')
    .description('Check daemon status')
    .action(async () => {
      await handleStatus();
    });

  // Config command
  program
    .command('config')
    .description('Manage configuration')
    .argument('[key]', 'Configuration key')
    .argument('[value]', 'Configuration value')
    .action(async (key, value) => {
      await handleConfig(key, value);
    });

  // Register command
  program
    .command('register')
    .description('Register with server using JWT token')
    .argument('<token>', 'JWT authentication token')
    .action(async (token) => {
      await handleRegister(token);
    });

  return program;
}

/**
 * Handle start command
 */
async function handleStart(options: { daemon?: boolean; verbose?: boolean }): Promise<void> {
  const daemon = options.daemon === true;
  const verbose = options.verbose === true;

  if (daemon && isDaemonRunning()) {
    console.error(chalk.red('Error: Daemon is already running'));
    process.exit(1);
  }

  if (verbose) {
    updateConfig({ logLevel: 'verbose' });
  }

  // Import and start the main application
  const { start } = await import('./index.js');
  await start(daemon);
}

/**
 * Handle stop command
 */
async function handleStop(): Promise<void> {
  if (!isDaemonRunning()) {
    console.error(chalk.red('Error: Daemon is not running'));
    process.exit(1);
  }

  await stopDaemon();
  console.log(chalk.green('✓ Daemon stopped'));
}

/**
 * Handle status command
 */
async function handleStatus(): Promise<void> {
  const running = isDaemonRunning();
  const pid = getDaemonPid();
  const config = getConfig();

  console.log(chalk.bold('Intella CLI Status:'));
  console.log(`  ${chalk.bold('Running:')} ${running ? chalk.green('Yes') : chalk.red('No')}`);
  if (running && pid) {
    console.log(`  ${chalk.bold('PID:')} ${chalk.cyan(pid.toString())}`);
  }
  console.log(`  ${chalk.bold('Sandbox Dir:')} ${chalk.cyan(config.sandboxDir)}`);
  console.log(`  ${chalk.bold('Redis URL:')} ${chalk.cyan(config.redisUrl)}`);
  console.log(`  ${chalk.bold('Log Level:')} ${chalk.cyan(config.logLevel)}`);
}

/**
 * Handle config command
 */
async function handleConfig(key?: string, value?: string): Promise<void> {
  if (!key) {
    // Show current config
    const config = getConfig();
    console.log(chalk.bold('Current Configuration:'));
    console.log(JSON.stringify(config, null, 2));
    return;
  }

  if (!value) {
    console.error(chalk.red(`Error: Usage: intella-cli config <key> <value>`));
    process.exit(1);
  }

  const updates: Record<string, any> = {};
  
  switch (key) {
    case 'redis-url':
      updates.redisUrl = value;
      break;
    case 'server-url':
      updates.serverUrl = value;
      break;
    case 'auth-token':
      updates.authToken = value;
      break;
    case 'sandbox-dir':
      updates.sandboxDir = value;
      break;
    case 'log-level':
      if (!['verbose', 'quiet', 'error'].includes(value)) {
        console.error(chalk.red('Error: Log level must be: verbose, quiet, or error'));
        process.exit(1);
      }
      updates.logLevel = value as 'verbose' | 'quiet' | 'error';
      break;
    default:
      console.error(chalk.red(`Error: Unknown config key: ${key}`));
      process.exit(1);
  }

  updateConfig(updates);
  console.log(chalk.green(`✓ Updated ${key} to ${value}`));
}

/**
 * Handle register command
 */
async function handleRegister(token: string): Promise<void> {
  if (!token) {
    console.error(chalk.red('Error: Usage: intella-cli register <token>'));
    process.exit(1);
  }

  updateConfig({ authToken: token });
  console.log(chalk.green('✓ Auth token registered'));
}
