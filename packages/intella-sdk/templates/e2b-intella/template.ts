/**
 * E2B Template for Intella SDK
 * 
 * This template creates a sandbox environment pre-configured for running
 * Intella SDK agents with proper environment variables and dependencies.
 * 
 * The template ensures:
 * - Node.js and npm are available
 * - Python 3 and pip are installed
 * - @intella/sdk is pre-installed globally
 * - @intella/cli is pre-installed globally
 */

import { Template, waitForTimeout } from 'e2b';

const _template = Template()
  .fromBaseImage()
  .setEnvs({
    // Intella SDK configuration
    INTELLA_SDK_ENABLED: 'true',
    NODE_ENV: 'production',
    
    // Note: Agent API keys (ANTHROPIC_API_KEY, etc.) and REDIS_URL should be passed
    // at runtime via SandboxConfig.env when creating sandboxes for users
    // This allows user-specific API keys and better security isolation
  })
  .npmInstall('@intella/sdk', { g: true })
  .npmInstall('@intella/cli', { g: true })
  .setStartCmd('echo "Intella SDK sandbox ready"', waitForTimeout(2_000));

// Export with type assertion to avoid TypeScript naming issue with complex chained types
export const template = _template as ReturnType<typeof Template>;
