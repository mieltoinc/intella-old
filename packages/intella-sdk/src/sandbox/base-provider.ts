import type {
  SandboxProviderType,
  SandboxConfig,
  CommandResult,
  CodeExecutionResult,
  ISandboxProvider,
  SandboxInfo,
} from '../types.js';

/**
 * Base sandbox provider
 * Abstract implementation that provides common functionality
 */
export abstract class BaseSandboxProvider implements ISandboxProvider {
  protected initialized = false;
  protected config: SandboxConfig = {};
  protected sandboxId: string | null = null;
  protected client: any | null = null;
  public readonly type: SandboxProviderType;

  constructor(type: SandboxProviderType, config?: SandboxConfig) {
    this.type = type;
    if (config) {
      this.config = { ...this.config, ...config };
      if(this.getClient) {
        this.client = this.getClient();
      }
    }
  }

  abstract getClient(): any;

  /**
   * Initialize/create a sandbox
   * If fromSandboxId is provided in config, will call fromSandbox instead
   */
  async initialize(config?: SandboxConfig): Promise<void> {
    if (config) {
      this.config = { ...this.config, ...config };
    }

    // If fromSandboxId is provided, use fromSandbox instead of creating new
    if (this.config.fromSandboxId) {
      return this.fromSandbox(this.config.fromSandboxId, config);
    }

    // Otherwise, call the provider-specific initialization
    return this.initializeSandbox(config);
  }

  /**
   * Provider-specific initialization (creates new sandbox)
   */
  protected abstract initializeSandbox(config?: SandboxConfig): Promise<void>;

  /**
   * Connect to an existing sandbox by ID
   */
  abstract fromSandbox(sandboxId: string, config?: SandboxConfig): Promise<any>;

  /**
   * Check if sandbox is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Close/cleanup the sandbox
   */
  abstract close(): Promise<void>;

  /**
   * Get sandbox ID
   */
  getSandboxId(): string | null {
    return this.sandboxId;
  }

  /**
   * Execute a command in the sandbox
   */
  abstract executeCommand(
    command: string,
    options?: {
      cwd?: string;
      env?: Record<string, string>;
      timeout?: number;
    }
  ): Promise<CommandResult>;

  /**
   * Run code (e.g., Python, JavaScript) in the sandbox
   */
  abstract runCode(
    code: string,
    options?: {
      language?: string;
      env?: Record<string, string>;
      timeout?: number;
      onStdout?: (data: string) => void;
      onStderr?: (data: string) => void;
    }
  ): Promise<CodeExecutionResult>;

  /**
   * Upload a file to the sandbox
   */
  abstract uploadFile(localPath: string, remotePath: string): Promise<void>;

  /**
   * Download a file from the sandbox
   */
  abstract downloadFile(remotePath: string, localPath: string): Promise<void>;

  /**
   * Read a file from the sandbox
   */
  abstract readFile(path: string): Promise<string>;

  /**
   * Write a file to the sandbox
   */
  abstract writeFile(path: string, content: string): Promise<void>;

  /**
   * List files in a directory
   */
  abstract listFiles(path: string): Promise<string[]>;

  /**
   * Check if a file exists
   */
  abstract fileExists(path: string): Promise<boolean>;

  /**
   * Delete a file
   */
  abstract deleteFile(path: string): Promise<void>;

  /**
   * Get sandbox status
   */
  abstract getStatus(): Promise<{
    isRunning: boolean;
    createdAt?: number;
    [key: string]: unknown;
  }>;

  /**
   * Get detailed sandbox information
   */
  abstract getInfo(sandboxId?: string): Promise<SandboxInfo>;

  /**
   * Ensure sandbox is initialized before operation
   */
  protected ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error(
        `Sandbox provider ${this.type} is not initialized. Call initialize() first.`
      );
    }
  }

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
}

