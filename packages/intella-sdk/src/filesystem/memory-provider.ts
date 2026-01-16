import type {
  FilesystemConfig,
  FileStats,
  DirectoryEntry,
  ToolCallMetadata,
} from '../types.js';
import { BaseFilesystemProvider } from './base-provider.js';

/**
 * In-memory filesystem provider
 * Useful for testing and ephemeral operations
 */
export class MemoryFilesystemProvider extends BaseFilesystemProvider {
  private fs: Map<string, Buffer | string> = new Map();
  private kv: Map<string, unknown> = new Map();
  private toolCalls: ToolCallMetadata[] = [];

  constructor() {
    super('memory');
  }

  /**
   * Initialize memory filesystem (no-op for memory provider)
   */
  async initialize(config?: FilesystemConfig): Promise<void> {
    this.config = { ...this.config, ...config };
    this.initialized = true;
  }

  /**
   * Close memory filesystem (clears all data)
   */
  async close(): Promise<void> {
    this.fs.clear();
    this.kv.clear();
    this.toolCalls = [];
    this.initialized = false;
  }

  // Filesystem operations
  async readFile(path: string): Promise<Buffer | string> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    const content = this.fs.get(normalizedPath);
    if (content === undefined) {
      throw new Error(`File not found: ${path}`);
    }
    return content;
  }

  async writeFile(path: string, data: Buffer | string): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    // Ensure parent directory exists
    const parentDir = normalizedPath.split('/').slice(0, -1).join('/');
    if (parentDir && !this.fs.has(parentDir)) {
      this.fs.set(parentDir, Buffer.from('')); // Mark as directory
    }
    this.fs.set(normalizedPath, typeof data === 'string' ? data : data);
  }

  async appendFile(path: string, data: Buffer | string): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    const existing = this.fs.get(normalizedPath);
    const existingContent: string = existing instanceof Buffer 
      ? existing.toString() 
      : (typeof existing === 'string' ? existing : '');
    const newData: string = data instanceof Buffer ? data.toString() : (typeof data === 'string' ? data : '');
    this.fs.set(normalizedPath, existingContent + newData);
  }

  async exists(path: string): Promise<boolean> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    return this.fs.has(normalizedPath);
  }

  async stat(path: string): Promise<FileStats> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    const content = this.fs.get(normalizedPath);
    if (content === undefined) {
      throw new Error(`Path not found: ${path}`);
    }

    const isDirectory = typeof content === 'string' && content === '';
    const isFile = !isDirectory;

    return {
      size: isFile ? (content instanceof Buffer ? content.length : content.length) : 0,
      isDirectory,
      isFile,
      createdAt: Date.now() / 1000,
      modifiedAt: Date.now() / 1000,
    };
  }

  async readdir(path: string): Promise<DirectoryEntry[]> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    const prefix = normalizedPath === '' ? '' : `${normalizedPath}/`;
    const entries: DirectoryEntry[] = [];
    const seen = new Set<string>();

    for (const [filePath] of this.fs.entries()) {
      if (filePath.startsWith(prefix) || (prefix === '' && !filePath.includes('/'))) {
        const relativePath = filePath.startsWith(prefix) ? filePath.slice(prefix.length) : filePath;
        const parts = relativePath.split('/');
        const name = parts[0];
        const entryPath = prefix === '' ? name : `${prefix}${name}`;

        if (name && !seen.has(entryPath)) {
          seen.add(entryPath);
          try {
            const stats = await this.stat(entryPath);
            entries.push({
              name,
              path: entryPath,
              stats,
            });
          } catch {
            // Skip if stat fails
          }
        }
      }
    }

    return entries;
  }

  async mkdir(path: string, recursive = false): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    
    if (recursive) {
      const parts = normalizedPath.split('/');
      let currentPath = '';
      for (const part of parts) {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        if (!this.fs.has(currentPath)) {
          this.fs.set(currentPath, Buffer.from('')); // Mark as directory
        }
      }
    } else {
      if (this.fs.has(normalizedPath)) {
        throw new Error(`Directory already exists: ${path}`);
      }
      this.fs.set(normalizedPath, Buffer.from('')); // Mark as directory
    }
  }

  async unlink(path: string, recursive = false): Promise<void> {
    this.ensureInitialized();
    const normalizedPath = this.normalizePath(path);
    
    if (!this.fs.has(normalizedPath)) {
      throw new Error(`Path not found: ${path}`);
    }

    const stats = await this.stat(normalizedPath);
    const prefix = `${normalizedPath}/`;

    if (stats.isDirectory) {
      if (recursive) {
        // Remove all files/directories under this path
        for (const [filePath] of this.fs.entries()) {
          if (filePath.startsWith(prefix) || filePath === normalizedPath) {
            this.fs.delete(filePath);
          }
        }
      } else {
        // Check if directory is empty
        const entries = await this.readdir(normalizedPath);
        if (entries.length > 0) {
          throw new Error(`Directory not empty: ${path}`);
        }
        this.fs.delete(normalizedPath);
      }
    } else {
      this.fs.delete(normalizedPath);
    }
  }

  async copy(src: string, dest: string): Promise<void> {
    this.ensureInitialized();
    const normalizedSrc = this.normalizePath(src);
    const normalizedDest = this.normalizePath(dest);
    const content = this.fs.get(normalizedSrc);
    if (content === undefined) {
      throw new Error(`Source not found: ${src}`);
    }
    this.fs.set(normalizedDest, content);
  }

  async move(src: string, dest: string): Promise<void> {
    await this.copy(src, dest);
    await this.unlink(src);
  }

  // Key-value operations
  async get(key: string): Promise<unknown> {
    this.ensureInitialized();
    return this.kv.get(key);
  }

  async set(key: string, value: unknown): Promise<void> {
    this.ensureInitialized();
    this.kv.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.ensureInitialized();
    this.kv.delete(key);
  }

  async listKeys(prefix?: string): Promise<string[]> {
    this.ensureInitialized();
    if (!prefix) {
      return Array.from(this.kv.keys());
    }
    return Array.from(this.kv.keys()).filter((key) => key.startsWith(prefix));
  }

  async hasKey(key: string): Promise<boolean> {
    this.ensureInitialized();
    return this.kv.has(key);
  }

  // Tool call tracking
  async recordToolCall(metadata: ToolCallMetadata): Promise<void> {
    this.ensureInitialized();
    this.toolCalls.push(metadata);
  }

  async getToolCallHistory(filter?: {
    tool?: string;
    status?: ToolCallMetadata['status'];
    since?: number;
    until?: number;
    limit?: number;
  }): Promise<ToolCallMetadata[]> {
    this.ensureInitialized();
    let results = [...this.toolCalls];

    if (filter) {
      if (filter.tool) {
        results = results.filter((tc) => tc.tool === filter.tool);
      }
      if (filter.status) {
        results = results.filter((tc) => tc.status === filter.status);
      }
      if (filter.since !== undefined) {
        results = results.filter((tc) => tc.startedAt >= filter.since!);
      }
      if (filter.until !== undefined) {
        results = results.filter((tc) => tc.startedAt <= filter.until!);
      }
      if (filter.limit !== undefined) {
        results = results.slice(0, filter.limit);
      }
    }

    return results.reverse(); // Most recent first
  }
}

