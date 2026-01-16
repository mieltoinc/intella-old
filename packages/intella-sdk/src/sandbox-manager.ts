import type { SandboxProviderType, SandboxConfig, ISandboxProvider } from './types.js';
import { E2BSandboxProvider } from './sandbox/e2b-provider.js';
import { DaytonaSandboxProvider } from './sandbox/daytona-provider.js';
import { ModalSandboxProvider } from './sandbox/modal-provider.js';

/**
 * Sandbox Manager
 * Manages sandbox provider instances and configurations
 */
export class SandboxManager {
  private sandboxes: Map<SandboxProviderType, ISandboxProvider> = new Map();
  private defaultProviderType: SandboxProviderType | null = null;
  private activeSandbox: ISandboxProvider | null = null;

  constructor(config?: {
    provider?: SandboxProviderType;
    config?: SandboxConfig;
  }) {
    // Initialize providers (but don't create sandboxes yet)
    if(config?.provider) {
      this.defaultProviderType = config.provider;
    }
    this.registerProvider('e2b', new E2BSandboxProvider(config?.config));
    this.registerProvider('daytona', new DaytonaSandboxProvider(config?.config));
    this.registerProvider('modal', new ModalSandboxProvider(config?.config));
  }

  /**
   * Register or update a sandbox provider instance
   */
  registerProvider(type: SandboxProviderType, provider: ISandboxProvider): void {
    if (provider.type !== type) {
      throw new Error(
        `Sandbox provider type mismatch: expected ${type}, got ${provider.type}`
      );
    }
    this.sandboxes.set(type, provider);
  }

  /**
   * Get a sandbox provider instance
   */
  getProvider(type?: SandboxProviderType): ISandboxProvider {
    const providerType = type || this.defaultProviderType;
    
    if (!providerType) {
      throw new Error(
        'No sandbox provider selected. Call selectProvider() or initializeSandbox() first.'
      );
    }

    const provider = this.sandboxes.get(providerType);
    
    if (!provider) {
      throw new Error(`Sandbox provider ${providerType} is not registered`);
    }
    
    return provider;
  }

  /**
   * List all available sandbox providers
   */
  listProviders(): SandboxProviderType[] {
    return Array.from(this.sandboxes.keys());
  }

  /**
   * Check if a provider is registered
   */
  hasProvider(type: SandboxProviderType): boolean {
    return this.sandboxes.has(type);
  }

  /**
   * Initialize/create a sandbox with the specified provider
   */
  async initializeSandbox(
    type: SandboxProviderType,
    config?: SandboxConfig
  ): Promise<ISandboxProvider> {
    const provider = this.getProvider(type);
    
    // Close existing active sandbox if different
    if (this.activeSandbox && this.activeSandbox !== provider) {
      try {
        await this.activeSandbox.close();
      } catch (error) {
        console.warn('Error closing previous sandbox:', error);
      }
    }

    await provider.initialize(config);
    this.activeSandbox = provider;
    this.defaultProviderType = type;

    return provider;
  }

  /**
   * Get the active sandbox provider
   */
  getActiveSandbox(): ISandboxProvider | null {
    return this.activeSandbox;
  }

  /**
   * Set the default provider type (does not initialize)
   */
  setDefaultProvider(type: SandboxProviderType): void {
    if (!this.sandboxes.has(type)) {
      throw new Error(`Sandbox provider ${type} is not registered`);
    }
    this.defaultProviderType = type;
  }

  /**
   * Get the default provider type
   */
  getDefaultProviderType(): SandboxProviderType | null {
    return this.defaultProviderType;
  }

  /**
   * Close the active sandbox
   */
  async closeActiveSandbox(): Promise<void> {
    if (this.activeSandbox) {
      try {
        await this.activeSandbox.close();
      } catch (error) {
        console.warn('Error closing active sandbox:', error);
      }
      this.activeSandbox = null;
    }
  }

  /**
   * Close all sandboxes
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.sandboxes.values()).map(
      async (provider) => {
        if (provider.isInitialized()) {
          try {
            await provider.close();
          } catch (error) {
            console.warn(`Error closing sandbox ${provider.type}:`, error);
          }
        }
      }
    );

    await Promise.all(closePromises);
    this.activeSandbox = null;
  }

  /**
   * Remove a provider (cannot remove if it's the active sandbox)
   */
  removeProvider(type: SandboxProviderType): void {
    const provider = this.sandboxes.get(type);
    
    if (provider && provider === this.activeSandbox) {
      throw new Error('Cannot remove the active sandbox provider. Close it first.');
    }
    
    this.sandboxes.delete(type);
    
    if (this.defaultProviderType === type) {
      this.defaultProviderType = null;
    }
  }
}

