/**
 * Security utilities for path validation and sandbox isolation
 */

import { resolve, relative, isAbsolute, normalize } from 'path';

/**
 * Security class for path validation
 */
export class Security {
  private sandboxDir: string;
  private resolvedSandboxDir: string;

  constructor(sandboxDir: string) {
    this.sandboxDir = sandboxDir;
    this.resolvedSandboxDir = resolve(sandboxDir);
    console.log(`sandbox directory: ${this.sandboxDir}`);
  }

  /**
   * Check if a path is safe (within sandbox bounds)
   */
  isPathSafe(path: string): boolean {
    try {
      const resolvedPath = this.resolveSandboxPath(path);
      const relativePath = relative(this.resolvedSandboxDir, resolvedPath);
      
      // Check for directory traversal attempts
      if (relativePath.startsWith('..') || relativePath.includes('..')) {
        return false;
      }
      
      // Ensure the resolved path is within sandbox
      return resolvedPath.startsWith(this.resolvedSandboxDir);
    } catch {
      return false;
    }
  }

  /**
   * Resolve a path relative to the sandbox directory
   */
  resolveSandboxPath(path: string): string {
    if (isAbsolute(path)) {
      // For absolute paths, ensure they're within sandbox
      const normalized = normalize(path);
      if (!normalized.startsWith(this.resolvedSandboxDir)) {
        throw new Error(`Path ${path} is outside sandbox directory`);
      }
      return normalized;
    }
    
    // For relative paths, resolve against sandbox directory
    return resolve(this.resolvedSandboxDir, path);
  }

  /**
   * Validate a path for a specific operation
   */
  validatePath(path: string, operation: 'read' | 'write' | 'delete'): string {
    if (!path || typeof path !== 'string') {
      throw new Error(`Invalid path: ${path}`);
    }

    const resolvedPath = this.resolveSandboxPath(path);
    
    if (!this.isPathSafe(resolvedPath)) {
      throw new Error(`Path ${path} is not safe for ${operation} operation`);
    }

    // Additional validation for delete operations
    if (operation === 'delete') {
      // Prevent deletion of the sandbox root directory itself
      if (resolvedPath === this.resolvedSandboxDir) {
        throw new Error('Cannot delete sandbox root directory');
      }
      
      // Prevent deletion of parent directories
      const relativePath = relative(this.resolvedSandboxDir, resolvedPath);
      if (relativePath === '' || relativePath === '.') {
        throw new Error('Cannot delete sandbox root directory');
      }
    }

    return resolvedPath;
  }

  /**
   * Get the sandbox directory path
   */
  getSandboxDir(): string {
    return this.resolvedSandboxDir;
  }

  /**
   * Normalize path (remove leading/trailing slashes, handle ..)
   */
  normalizePath(path: string): string {
    return path
      .split('/')
      .filter((segment) => segment !== '' && segment !== '.')
      .reduce((acc, segment) => {
        if (segment === '..') {
          acc.pop();
        } else {
          acc.push(segment);
        }
        return acc;
      }, [] as string[])
      .join('/');
  }
}
