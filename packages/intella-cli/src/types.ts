/**
 * Type definitions for Intella CLI
 */

/**
 * Command execution result
 */
export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  executionTime: number;
}

/**
 * Code execution result
 */
export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTime: number;
}

/**
 * File operation result
 */
export interface FileResult {
  content?: string;
  files?: string[];
  exists?: boolean;
  success: boolean;
}

/**
 * Execution options
 */
export interface ExecOptions {
  cwd?: string;
  env?: Record<string, string>;
  timeout?: number;
}

/**
 * Command message from server
 */
export interface CommandMessage {
  id: string; // Unique command ID
  type: 'execute' | 'read' | 'write' | 'list' | 'delete' | 'run_code' | 'file_exists' | 'agent';
  command?: string; // For execute type
  code?: string; // For run_code type
  language?: string; // For run_code type
  path?: string; // For file operations
  content?: string; // For write operations
  prompt?: string; // For agent type
  agentType?: string; // For agent type (e.g., 'claude', 'codex')
  options?: ExecOptions;
  timestamp: number;
}

/**
 * Stream chunk result for agent responses
 */
export interface StreamChunkResult {
  chunk: string;
  isDone: boolean;
  chunkType: 'stream-chunk' | 'final-result';
}

/**
 * Result message to server
 */
export interface ResultMessage {
  commandId: string;
  type: 'success' | 'error' | 'stream-chunk';
  result?: CommandResult | CodeExecutionResult | FileResult | StreamChunkResult;
  error?: string;
  timestamp: number;
}

/**
 * Configuration interface
 */
export interface Config {
  redisUrl: string;
  serverUrl?: string;
  authToken?: string;
  sandboxDir: string;
  logLevel: 'verbose' | 'quiet' | 'error';
}

/**
 * Session handler state
 */
export interface SessionState {
  sandboxId: string;
  sessionId: string;
  isActive: boolean;
  startedAt: number;
}
