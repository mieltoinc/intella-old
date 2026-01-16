import type {
  FilesystemProviderType,
  FilesystemConfig,
  FileStats,
  DirectoryEntry,
  ToolCallMetadata,
  IFilesystemProvider,
} from '../types.js';

/**
 * Base filesystem provider
 * Abstract implementation that provides common functionality
 */
export abstract class BaseFilesystemProvider implements IFilesystemProvider {
  protected initialized = false;
  protected config: FilesystemConfig = {};
  public readonly type: FilesystemProviderType;

  constructor(type: FilesystemProviderType) {
    this.type = type;
  }

  /**
   * Initialize the filesystem
   */
  abstract initialize(config?: FilesystemConfig): Promise<void>;

  /**
   * Check if filesystem is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Close/cleanup the filesystem
   */
  abstract close(): Promise<void>;

  // Filesystem operations
  abstract readFile(path: string): Promise<Buffer | string>;
  abstract writeFile(path: string, data: Buffer | string): Promise<void>;
  abstract appendFile(path: string, data: Buffer | string): Promise<void>;
  abstract exists(path: string): Promise<boolean>;
  abstract stat(path: string): Promise<FileStats>;
  abstract readdir(path: string): Promise<DirectoryEntry[]>;
  abstract mkdir(path: string, recursive?: boolean): Promise<void>;
  abstract unlink(path: string, recursive?: boolean): Promise<void>;
  abstract copy(src: string, dest: string): Promise<void>;
  abstract move(src: string, dest: string): Promise<void>;

  // Key-value operations
  abstract get(key: string): Promise<unknown>;
  abstract set(key: string, value: unknown): Promise<void>;
  abstract delete(key: string): Promise<void>;
  abstract listKeys(prefix?: string): Promise<string[]>;
  abstract hasKey(key: string): Promise<boolean>;

  // Tool call tracking
  abstract recordToolCall(metadata: ToolCallMetadata): Promise<void>;
  abstract getToolCallHistory(filter?: {
    tool?: string;
    status?: ToolCallMetadata['status'];
    since?: number;
    until?: number;
    limit?: number;
  }): Promise<ToolCallMetadata[]>;

  /**
   * Normalize path (remove leading/trailing slashes, handle ..)
   */
  protected normalizePath(path: string): string {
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

  /**
   * Ensure filesystem is initialized before operation
   */
  protected ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error(
        `Filesystem provider ${this.type} is not initialized. Call initialize() first.`
      );
    }
  }
}

