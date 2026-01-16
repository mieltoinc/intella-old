/**
 * Filesystem operations with security validation
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative as pathRelative } from 'path';
import { Security } from './security.js';

/**
 * Filesystem class for secure file operations
 */
export class Filesystem {
  private security: Security;

  constructor(security: Security) {
    this.security = security;
  }

  /**
   * Read a file
   */
  async readFile(path: string): Promise<string> {
    const safePath = this.security.validatePath(path, 'read');
    
    if (!existsSync(safePath)) {
      throw new Error(`File not found: ${path}`);
    }

    const stats = statSync(safePath);
    if (!stats.isFile()) {
      throw new Error(`Path is not a file: ${path}`);
    }

    return readFileSync(safePath, 'utf-8');
  }

  /**
   * Write a file (creates directories if needed)
   */
  async writeFile(path: string, content: string): Promise<void> {
    const safePath = this.security.validatePath(path, 'write');
    const dir = dirname(safePath);
    
    // Create directory if it doesn't exist
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    writeFileSync(safePath, content, 'utf-8');
  }

  /**
   * List files in a directory
   */
  async listFiles(path: string): Promise<string[]> {
    const safePath = this.security.validatePath(path, 'read');
    
    if (!existsSync(safePath)) {
      throw new Error(`Directory not found: ${path}`);
    }

    const stats = statSync(safePath);
    if (!stats.isDirectory()) {
      throw new Error(`Path is not a directory: ${path}`);
    }

    const entries = readdirSync(safePath);
    const sandboxDir = this.security.getSandboxDir();
    
    // Return relative paths from sandbox root
    return entries.map(entry => {
      const fullPath = join(safePath, entry);
      return pathRelative(sandboxDir, fullPath);
    });
  }

  /**
   * Delete a file or directory
   */
  async deleteFile(path: string): Promise<void> {
    const safePath = this.security.validatePath(path, 'delete');
    
    if (!existsSync(safePath)) {
      throw new Error(`File or directory not found: ${path}`);
    }

    rmSync(safePath, { recursive: true, force: true });
  }

  /**
   * Check if a file exists
   */
  async fileExists(path: string): Promise<boolean> {
    try {
      const safePath = this.security.validatePath(path, 'read');
      return existsSync(safePath);
    } catch {
      return false;
    }
  }
}
