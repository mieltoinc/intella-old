/**
 * Command and code execution using Bun
 */

import type { CommandResult, CodeExecutionResult, ExecOptions } from '../types.js';

/**
 * Executor class for running commands and code
 */
export class Executor {
  private defaultTimeout: number;
  private defaultCwd: string;

  constructor(defaultCwd: string, defaultTimeout: number = 60000) {
    this.defaultCwd = defaultCwd;
    this.defaultTimeout = defaultTimeout;
  }

  /**
   * Execute a shell command
   */
  async executeCommand(
    command: string,
    options?: ExecOptions
  ): Promise<CommandResult> {
    const startTime = Date.now();
    const timeout = options?.timeout || this.defaultTimeout;
    const cwd = options?.cwd || this.defaultCwd;
    const env = {
      ...process.env,
      ...options?.env,
    };

    try {
      // Use Bun.spawn for command execution
      // Parse command into executable and args
      const parts = command.trim().split(/\s+/);
      const executable = parts[0];
      const args = parts.slice(1);
      
      const proc = Bun.spawn([executable, ...args], {
        cwd,
        env,
        stdout: 'pipe',
        stderr: 'pipe',
      });

      // Set up timeout
      const timeoutId = setTimeout(() => {
        proc.kill();
      }, timeout);

      // Wait for process to complete
      const exitCode = await proc.exited;
      clearTimeout(timeoutId);

      // Read stdout and stderr
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();

      const executionTime = Date.now() - startTime;

      return {
        exitCode,
        stdout: stdout || '',
        stderr: stderr || '',
        executionTime,
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      return {
        exitCode: 1,
        stdout: '',
        stderr: error instanceof Error ? error.message : String(error),
        executionTime,
      };
    }
  }

  /**
   * Run code in a specific language
   */
  async runCode(
    code: string,
    language: string,
    options?: ExecOptions
  ): Promise<CodeExecutionResult> {
    const startTime = Date.now();
    const timeout = options?.timeout || this.defaultTimeout;
    const cwd = options?.cwd || this.defaultCwd;
    const env = {
      ...process.env,
      ...options?.env,
    };

    try {
      let command: string;
      let args: string[] = [];

      // Determine command based on language
      switch (language.toLowerCase()) {
        case 'javascript':
        case 'js':
          // Use Bun to execute JavaScript
          command = 'bun';
          args = ['-e', code];
          break;
        case 'typescript':
        case 'ts':
          // Use Bun to execute TypeScript
          command = 'bun';
          args = ['-e', code];
          break;
        case 'python':
        case 'py':
          command = 'python3';
          args = ['-c', code];
          break;
        case 'shell':
        case 'sh':
        case 'bash':
          command = 'bash';
          args = ['-c', code];
          break;
        default:
          throw new Error(`Unsupported language: ${language}`);
      }

      const proc = Bun.spawn([command, ...args], {
        cwd,
        env,
        stdout: 'pipe',
        stderr: 'pipe',
      });

      // Set up timeout
      const timeoutId = setTimeout(() => {
        proc.kill();
      }, timeout);

      // Wait for process to complete
      const exitCode = await proc.exited;
      clearTimeout(timeoutId);

      // Read stdout and stderr
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();

      const executionTime = Date.now() - startTime;

      return {
        exitCode,
        stdout: stdout || '',
        stderr: stderr || '',
        executionTime,
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      return {
        exitCode: 1,
        stdout: '',
        stderr: error instanceof Error ? error.message : String(error),
        executionTime,
      };
    }
  }
}
