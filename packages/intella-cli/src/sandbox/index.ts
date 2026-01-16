/**
 * Sandbox interface - Main class that integrates filesystem, executor, and security
 */

import { Security } from './security.js';
import { Executor } from './executor.js';
import { Filesystem } from './filesystem.js';
import type { CommandResult, CodeExecutionResult, ExecOptions } from '../types.js';
import { existsSync, mkdirSync } from 'fs';

/**
 * Sandbox class - Unified interface for all sandbox operations
 */
export class Sandbox {
  private filesystem: Filesystem;
  private executor: Executor;
  private security: Security;
  private sandboxDir: string;
  private initialized: boolean = false;

  constructor(sandboxDir: string) {
    this.sandboxDir = sandboxDir;
    this.security = new Security(sandboxDir);
    this.executor = new Executor(this.security.getSandboxDir());
    this.filesystem = new Filesystem(this.security);
    console.log(`Sandbox initialized at ${this.sandboxDir}`);
  }

  /**
   * Initialize the sandbox (create directory if needed)
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    const resolvedDir = this.security.getSandboxDir();
    
    if (!existsSync(resolvedDir)) {
      mkdirSync(resolvedDir, { recursive: true });
    }

    this.initialized = true;
  }

  /**
   * Get the sandbox directory path
   */
  getSandboxDir(): string {
    return this.security.getSandboxDir();
  }

  // File operations

  /**
   * Read a file
   */
  async readFile(path: string): Promise<string> {
    this.ensureInitialized();
    return this.filesystem.readFile(path);
  }

  /**
   * Write a file
   */
  async writeFile(path: string, content: string): Promise<void> {
    this.ensureInitialized();
    return this.filesystem.writeFile(path, content);
  }

  /**
   * List files in a directory
   */
  async listFiles(path: string): Promise<string[]> {
    this.ensureInitialized();
    return this.filesystem.listFiles(path);
  }

  /**
   * Delete a file or directory
   */
  async deleteFile(path: string): Promise<void> {
    this.ensureInitialized();
    return this.filesystem.deleteFile(path);
  }

  /**
   * Check if a file exists
   */
  async fileExists(path: string): Promise<boolean> {
    this.ensureInitialized();
    return this.filesystem.fileExists(path);
  }

  // Execution operations

  /**
   * Execute a command
   */
  async executeCommand(
    command: string,
    options?: ExecOptions
  ): Promise<CommandResult> {
    this.ensureInitialized();
    return this.executor.executeCommand(command, options);
  }

  /**
   * Run code in a specific language
   */
  async runCode(
    code: string,
    language: string,
    options?: ExecOptions
  ): Promise<CodeExecutionResult> {
    this.ensureInitialized();
    return this.executor.runCode(code, language, options);
  }

  /**
   * Ensure sandbox is initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('Sandbox not initialized. Call initialize() first.');
    }
  }
}
