// Main SDK exports
export { IntellaSDK } from './sdk.js';

// Type exports
export type {
  AgentType,
  AgentConfig,
  TaskRequest,
  TaskResponse,
  StreamChunk,
  OrchestrationStrategy,
  OrchestrationRequest,
  OrchestrationResponse,
  IAgent,
  FilesystemProviderType,
  FilesystemConfig,
  FileStats,
  DirectoryEntry,
  ToolCallMetadata,
  IFilesystemProvider,
  SandboxProviderType,
  SandboxConfig,
  SandboxExecutionResult,
  SandboxInfo,
  CommandResult,
  ISandboxProvider,
  TextPart,
  FilePart,
  MessageContent,
} from './types.js';

// Agent exports
export { BaseAgent } from './agents/base-agent.js';
export { IntellaLiteAgent } from './agents/intella-lite-agent.js';
export { ClaudeAgent } from './agents/claude-agent.js';
export { CodexAgent } from './agents/codex-agent.js';
export { OpenCodeAgent } from './agents/opencode-agent.js';

// Manager and orchestrator exports
export { AgentManager } from './agent-manager.js';
export { Orchestrator } from './orchestrator.js';
export { FilesystemManager } from './filesystem-manager.js';
export { SandboxManager } from './sandbox-manager.js';

// Filesystem provider exports
export {
  BaseFilesystemProvider,
  AgentFSProvider,
  MemoryFilesystemProvider,
} from './filesystem/index.js';

// Sandbox provider exports
export { BaseSandboxProvider } from './sandbox/base-provider.js';
export { E2BSandboxProvider } from './sandbox/e2b-provider.js';
export { DaytonaSandboxProvider } from './sandbox/daytona-provider.js';
export { ModalSandboxProvider } from './sandbox/modal-provider.js';

// Utility exports
export {
  extractCodeBlocks,
  extractCodeBlock,
  extractCode,
  type CodeBlock,
  type ExtractCodeBlocksOptions,
} from './utils/code-extractor.js';

