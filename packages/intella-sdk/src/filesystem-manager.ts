import type {
  FilesystemProviderType,
  FilesystemConfig,
  IFilesystemProvider,
  FileStats,
  DirectoryEntry,
  ToolCallMetadata,
} from './types.js';
import { AgentFSProvider } from './filesystem/agentfs-provider.js';
import { MemoryFilesystemProvider } from './filesystem/memory-provider.js';

/**
 * Filesystem Manager
 * Manages filesystem provider instances and configurations
 */
export class FilesystemManager {
  private providers: Map<FilesystemProviderType, IFilesystemProvider> = new Map();
  private defaultProviderType: FilesystemProviderType | null = null;
  private currentProvider: IFilesystemProvider | null = null;

  constructor() {
    // Initialize default providers
    this.registerProvider('agentfs', new AgentFSProvider());
    this.registerProvider('memory', new MemoryFilesystemProvider());
  }

  /**
   * Register or update a filesystem provider instance
   */
  registerProvider(type: FilesystemProviderType, provider: IFilesystemProvider): void {
    if (provider.type !== type) {
      throw new Error(`Provider type mismatch: expected ${type}, got ${provider.type}`);
    }
    this.providers.set(type, provider);
  }

  /**
   * Get a filesystem provider instance
   */
  getProvider(type?: FilesystemProviderType): IFilesystemProvider {
    if (type) {
      const provider = this.providers.get(type);
      if (!provider) {
        throw new Error(`Filesystem provider ${type} is not registered`);
      }
      return provider;
    }

    // Return current provider if set, otherwise default
    if (this.currentProvider) {
      return this.currentProvider;
    }

    if (this.defaultProviderType) {
      const provider = this.providers.get(this.defaultProviderType);
      if (provider) {
        return provider;
      }
    }

    throw new Error('No filesystem provider is initialized. Call initializeFilesystem() first.');
  }

  /**
   * Initialize a filesystem provider
   */
  async initializeFilesystem(
    type: FilesystemProviderType,
    config?: FilesystemConfig
  ): Promise<IFilesystemProvider> {
    const provider = this.getProvider(type);
    await provider.initialize(config);
    this.currentProvider = provider;
    if (!this.defaultProviderType) {
      this.defaultProviderType = type;
    }
    return provider;
  }

  /**
   * Check if filesystem is initialized
   */
  isInitialized(): boolean {
    if (this.currentProvider) {
      return this.currentProvider.isInitialized();
    }
    return false;
  }

  /**
   * Close the current filesystem provider
   */
  async closeFilesystem(): Promise<void> {
    if (this.currentProvider) {
      await this.currentProvider.close();
      this.currentProvider = null;
    }
  }

  /**
   * List all available filesystem providers
   */
  listProviders(): FilesystemProviderType[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Check if a provider is registered
   */
  hasProvider(type: FilesystemProviderType): boolean {
    return this.providers.has(type);
  }

  /**
   * Set the default provider type
   */
  setDefaultProvider(type: FilesystemProviderType): void {
    if (!this.providers.has(type)) {
      throw new Error(`Filesystem provider ${type} is not registered`);
    }
    this.defaultProviderType = type;
  }

  /**
   * Get the default provider type
   */
  getDefaultProviderType(): FilesystemProviderType | null {
    return this.defaultProviderType;
  }

  /**
   * Get current provider type
   */
  getCurrentProviderType(): FilesystemProviderType | null {
    return this.currentProvider?.type || null;
  }

  // Convenience methods that delegate to current provider
  async readFile(path: string): Promise<Buffer | string> {
    return this.getProvider().readFile(path);
  }

  async writeFile(path: string, data: Buffer | string): Promise<void> {
    return this.getProvider().writeFile(path, data);
  }

  async appendFile(path: string, data: Buffer | string): Promise<void> {
    return this.getProvider().appendFile(path, data);
  }

  async exists(path: string): Promise<boolean> {
    return this.getProvider().exists(path);
  }

  async stat(path: string): Promise<FileStats> {
    return this.getProvider().stat(path);
  }

  async readdir(path: string): Promise<DirectoryEntry[]> {
    return this.getProvider().readdir(path);
  }

  async mkdir(path: string, recursive?: boolean): Promise<void> {
    return this.getProvider().mkdir(path, recursive);
  }

  async unlink(path: string, recursive?: boolean): Promise<void> {
    return this.getProvider().unlink(path, recursive);
  }

  async copy(src: string, dest: string): Promise<void> {
    return this.getProvider().copy(src, dest);
  }

  async move(src: string, dest: string): Promise<void> {
    return this.getProvider().move(src, dest);
  }

  async get(key: string): Promise<unknown> {
    return this.getProvider().get(key);
  }

  async set(key: string, value: unknown): Promise<void> {
    return this.getProvider().set(key, value);
  }

  async delete(key: string): Promise<void> {
    return this.getProvider().delete(key);
  }

  async listKeys(prefix?: string): Promise<string[]> {
    return this.getProvider().listKeys(prefix);
  }

  async hasKey(key: string): Promise<boolean> {
    return this.getProvider().hasKey(key);
  }

  async recordToolCall(metadata: ToolCallMetadata): Promise<void> {
    return this.getProvider().recordToolCall(metadata);
  }

  async getToolCallHistory(filter?: {
    tool?: string;
    status?: ToolCallMetadata['status'];
    since?: number;
    until?: number;
    limit?: number;
  }): Promise<ToolCallMetadata[]> {
    return this.getProvider().getToolCallHistory(filter);
  }
}

