/**
 * Configuration management for Intella CLI
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import type { Config } from './types.js';

const CONFIG_FILE_NAME = 'config.json';
const CONFIG_DIR_NAME = '.intella';

/**
 * Get config file path (local takes precedence over home directory)
 */
function getConfigPath(): string {
  const localConfig = join(process.cwd(), CONFIG_DIR_NAME, CONFIG_FILE_NAME);
  if (existsSync(localConfig)) {
    return localConfig;
  }
  return join(homedir(), CONFIG_DIR_NAME, CONFIG_FILE_NAME);
}

/**
 * Get sandbox directory path
 */
function getSandboxDir(): string {
  const localSandbox = join(process.cwd(), CONFIG_DIR_NAME);
  if (existsSync(localSandbox)) {
    return localSandbox;
  }
  return join(process.cwd(), CONFIG_DIR_NAME);
}

/**
 * Default configuration
 */
const defaultConfig: Config = {
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  serverUrl: process.env.INTELLA_SERVER_URL,
  authToken: process.env.INTELLA_AUTH_TOKEN,
  sandboxDir: getSandboxDir(),
  logLevel: 'error',
};

/**
 * Load configuration from file or environment
 */
export function loadConfig(): Config {
  const configPath = getConfigPath();
  
  if (existsSync(configPath)) {
    try {
      const fileContent = readFileSync(configPath, 'utf-8');
      const fileConfig = JSON.parse(fileContent) as Partial<Config>;
      return {
        ...defaultConfig,
        ...fileConfig,
        // Ensure sandboxDir is set
        sandboxDir: fileConfig.sandboxDir || defaultConfig.sandboxDir,
      };
    } catch (error) {
      console.error(`Failed to load config from ${configPath}:`, error);
      return defaultConfig;
    }
  }
  
  return defaultConfig;
}

/**
 * Save configuration to file
 */
export function saveConfig(config: Partial<Config>): void {
  const configPath = getConfigPath();
  const configDir = dirname(configPath);
  
  // Create config directory if it doesn't exist
  if (!existsSync(configDir)) {
    mkdirSync(configDir, { recursive: true });
  }
  
  // Load existing config and merge
  const existingConfig = existsSync(configPath)
    ? JSON.parse(readFileSync(configPath, 'utf-8'))
    : {};
  
  const mergedConfig = {
    ...existingConfig,
    ...config,
  };
  
  writeFileSync(configPath, JSON.stringify(mergedConfig, null, 2), 'utf-8');
}

/**
 * Get configuration instance (singleton)
 */
let configInstance: Config | null = null;

export function getConfig(): Config {
  if (!configInstance) {
    configInstance = loadConfig();
  }
  return configInstance;
}

/**
 * Update configuration
 */
export function updateConfig(updates: Partial<Config>): void {
  saveConfig(updates);
  configInstance = loadConfig();
}
