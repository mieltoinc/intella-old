// Note: agentfs-sdk needs to be installed separately
// npm install agentfs-sdk
import { AgentFS } from 'agentfs-sdk';
import type {
  FilesystemConfig,
  FileStats,
  DirectoryEntry,
  ToolCallMetadata,
} from '../types.js';
import { BaseFilesystemProvider } from './base-provider.js';

/**
 * AgentFS filesystem provider
 * Uses Turso's AgentFS SDK for SQLite-based agent filesystem
 */
export class AgentFSProvider extends BaseFilesystemProvider {
  private agentFS: any = null; // AgentFS instance (typed as any due to SDK)

  constructor() {
    super('agentfs');
  }

  /**
   * Initialize AgentFS filesystem
   */
  async initialize(config?: FilesystemConfig): Promise<void> {
    this.config = { ...this.config, ...config };

    try {
      // Initialize AgentFS based on configuration
      if (this.config.dbPath) {
        // Use explicit database path
        this.agentFS = await AgentFS.open({ path: this.config.dbPath });
      } else if (this.config.agentId) {
        // Use agent ID (creates .agentfs/{agentId}.db)
        this.agentFS = await AgentFS.open({ id: this.config.agentId });
      } else {
        throw new Error('No agent ID or database path provided');
      }

      this.initialized = true;
    } catch (error) {
      throw new Error(`Failed to initialize AgentFS: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Close AgentFS filesystem
   */
  async close(): Promise<void> {
    if (this.agentFS) {
      // AgentFS doesn't expose a close method in the SDK,
      // but we can clear the reference
      this.agentFS = null;
      this.initialized = false;
    }
  }

  // Filesystem operations
  async readFile(path: string): Promise<Buffer | string> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      const content = await this.agentFS.fs.readFile(normalizedPath);
      // AgentFS may return string or Buffer, return as-is
      return content;
    } catch (error) {
      throw new Error(`Failed to read file ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async writeFile(path: string, data: Buffer | string): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      await this.agentFS.fs.writeFile(normalizedPath, data);
    } catch (error) {
      throw new Error(`Failed to write file ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async appendFile(path: string, data: Buffer | string): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      // Read existing content
      let existingContent = '';
      try {
        const existing = await this.agentFS.fs.readFile(normalizedPath);
        existingContent = existing instanceof Buffer ? existing.toString() : existing;
      } catch {
        // File doesn't exist, start with empty string
      }

      // Write combined content
      const newContent = existingContent + (data instanceof Buffer ? data.toString() : data);
      await this.agentFS.fs.writeFile(normalizedPath, newContent);
    } catch (error) {
      throw new Error(`Failed to append to file ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async exists(path: string): Promise<boolean> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      await this.agentFS.fs.stat(normalizedPath);
      return true;
    } catch {
      return false;
    }
  }

  async stat(path: string): Promise<FileStats> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      const stats = await this.agentFS.fs.stat(normalizedPath);
      return {
        size: stats.size || 0,
        isDirectory: stats.isDirectory || false,
        isFile: stats.isFile || false,
        createdAt: stats.createdAt,
        modifiedAt: stats.modifiedAt,
      };
    } catch (error) {
      throw new Error(`Failed to stat ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async readdir(path: string): Promise<DirectoryEntry[]> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      const entries = await this.agentFS.fs.readdir(normalizedPath);
      const result: DirectoryEntry[] = [];

      for (const entry of entries) {
        const entryPath = normalizedPath === '' ? entry : `${normalizedPath}/${entry}`;
        const stats = await this.stat(entryPath);
        result.push({
          name: entry,
          path: entryPath,
          stats,
        });
      }

      return result;
    } catch (error) {
      throw new Error(`Failed to read directory ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async mkdir(path: string, recursive = false): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      // AgentFS may support recursive mkdir through the SDK
      // If not, we'll create parent directories manually if recursive is true
      if (recursive) {
        const parts = normalizedPath.split('/');
        let currentPath = '';
        for (const part of parts) {
          currentPath = currentPath ? `${currentPath}/${part}` : part;
          try {
            await this.agentFS.fs.mkdir(currentPath);
          } catch (err: any) {
            // Ignore if directory already exists
            if (!err?.message?.includes('exists')) {
              throw err;
            }
          }
        }
      } else {
        await this.agentFS.fs.mkdir(normalizedPath);
      }
    } catch (error) {
      throw new Error(`Failed to create directory ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async unlink(path: string, recursive = false): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    try {
      const stats = await this.stat(normalizedPath);
      if (stats.isDirectory) {
        if (recursive) {
          const entries = await this.readdir(normalizedPath);
          for (const entry of entries) {
            await this.unlink(entry.path, true);
          }
        }
        await this.agentFS.fs.rmdir(normalizedPath);
      } else {
        await this.agentFS.fs.unlink(normalizedPath);
      }
    } catch (error) {
      throw new Error(`Failed to delete ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async copy(src: string, dest: string): Promise<void> {
    this.ensureInitialized();
    const normalizedSrc = this.normalizePath(src);
    const normalizedDest = this.normalizePath(dest);
    try {
      const content = await this.readFile(normalizedSrc);
      await this.writeFile(normalizedDest, content);
    } catch (error) {
      throw new Error(`Failed to copy ${src} to ${dest}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async move(src: string, dest: string): Promise<void> {
    this.ensureInitialized();
    const normalizedSrc = this.normalizePath(src);
    const normalizedDest = this.normalizePath(dest);
    try {
      await this.copy(normalizedSrc, normalizedDest);
      await this.unlink(normalizedSrc);
    } catch (error) {
      throw new Error(`Failed to move ${src} to ${dest}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Key-value operations
  async get(key: string): Promise<unknown> {
    this.ensureInitialized();
    try {
      return await this.agentFS.kv.get(key);
    } catch (error) {
      throw new Error(`Failed to get key ${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async set(key: string, value: unknown): Promise<void> {
    this.ensureInitialized();
    try {
      await this.agentFS.kv.set(key, value);
    } catch (error) {
      throw new Error(`Failed to set key ${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async delete(key: string): Promise<void> {
    this.ensureInitialized();
    try {
      await this.agentFS.kv.delete(key);
    } catch (error) {
      throw new Error(`Failed to delete key ${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async listKeys(prefix?: string): Promise<string[]> {
    this.ensureInitialized();
    try {
      // AgentFS may have a list method or we need to query directly
      // For now, we'll use a method that might exist or throw a not implemented error
      if (this.agentFS.kv.list) {
        return await this.agentFS.kv.list(prefix);
      }
      // If list method doesn't exist, we'll need to implement it differently
      // This might require direct SQLite access which isn't exposed by the SDK
      throw new Error('listKeys is not directly supported by AgentFS SDK. Consider using SQL queries directly.');
    } catch (error) {
      throw new Error(`Failed to list keys: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async hasKey(key: string): Promise<boolean> {
    this.ensureInitialized();
    try {
      const value = await this.get(key);
      return value !== null && value !== undefined;
    } catch {
      return false;
    }
  }

  // Tool call tracking
  async recordToolCall(metadata: ToolCallMetadata): Promise<void> {
    this.ensureInitialized();
    try {
      await this.agentFS.tools.record(
        metadata.tool,
        metadata.startedAt,
        metadata.endedAt,
        metadata.input || {},
        metadata.output || {}
      );
    } catch (error) {
      throw new Error(`Failed to record tool call: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async getToolCallHistory(filter?: {
    tool?: string;
    status?: ToolCallMetadata['status'];
    since?: number;
    until?: number;
    limit?: number;
  }): Promise<ToolCallMetadata[]> {
    this.ensureInitialized();
    try {
      // AgentFS tools API might have a query method
      // If not, we'll need to query the SQLite database directly
      if (this.agentFS.tools.query) {
        const results = await this.agentFS.tools.query(filter);
        return results.map((r: any) => ({
          tool: r.tool,
          startedAt: r.startedAt,
          endedAt: r.endedAt,
          input: r.input,
          output: r.output,
          status: r.status,
          error: r.error,
        }));
      }
      // If query method doesn't exist, return empty array for now
      // In a real implementation, you might want to access the database directly
      throw new Error('getToolCallHistory is not directly supported by AgentFS SDK. Consider using SQL queries directly.');
    } catch (error) {
      throw new Error(`Failed to get tool call history: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

