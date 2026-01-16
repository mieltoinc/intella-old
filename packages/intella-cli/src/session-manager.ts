/**
 * Session manager for handling multiple concurrent sessions
 */

import { Sandbox } from './sandbox/index.js';
import { createCommandSubscriber, publishResult, publishStreamChunk } from './redis-client.js';
import type { CommandMessage, ResultMessage, SessionState } from './types.js';
import { getConfig } from './config.js';
import { IntellaSDK } from '@intella/sdk';
import type { AgentType, TaskRequest } from '@intella/sdk';

/**
 * Session handler for a single session
 */
class SessionHandler {
  sandboxId: string;
  sessionId: string;
  sandbox: Sandbox;
  commandSubscriber: AsyncGenerator<CommandMessage, void, unknown>;
  isActive: boolean;
  startedAt: number;
  private redisUrl: string;

  constructor(
    sandboxId: string,
    sessionId: string,
    sandboxDir: string,
    redisUrl: string
  ) {
    this.sandboxId = sandboxId;
    this.sessionId = sessionId;
    this.redisUrl = redisUrl;
    this.sandbox = new Sandbox(sandboxDir);
    this.isActive = false;
    this.startedAt = Date.now();
    this.commandSubscriber = createCommandSubscriber(redisUrl, sandboxId);
  }

  /**
   * Start the session handler
   */
  async start(): Promise<void> {
    if (this.isActive) {
      return;
    }

    await this.sandbox.initialize();
    this.isActive = true;

    // Start processing commands
    this.processCommands().catch((error) => {
      console.error(`Error in session ${this.sessionId}:`, error);
      this.isActive = false;
    });
  }

  /**
   * Stop the session handler
   */
  async stop(): Promise<void> {
    this.isActive = false;
  }

  /**
   * Process commands from Redis stream
   */
  private async processCommands(): Promise<void> {
    for await (const cmd of this.commandSubscriber) {
      if (!this.isActive) {
        break;
      }

      try {
        await this.handleCommand(cmd);
      } catch (error) {
        console.error(`Error handling command ${cmd.id}:`, error);
        await this.sendError(cmd.id, error instanceof Error ? error.message : String(error));
      }
    }
  }

  /**
   * Handle a command
   */
  private async handleCommand(cmd: CommandMessage): Promise<void> {
    let result: ResultMessage;

    try {
      switch (cmd.type) {
        case 'execute':
          if (!cmd.command) {
            throw new Error('Command is required for execute type');
          }
          const execResult = await this.sandbox.executeCommand(cmd.command, cmd.options);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: execResult,
            timestamp: Date.now(),
          };
          break;

        case 'run_code':
          if (!cmd.code || !cmd.language) {
            throw new Error('Code and language are required for run_code type');
          }
          const codeResult = await this.sandbox.runCode(cmd.code, cmd.language, cmd.options);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: codeResult,
            timestamp: Date.now(),
          };
          break;

        case 'read':
          if (!cmd.path) {
            throw new Error('Path is required for read type');
          }
          const content = await this.sandbox.readFile(cmd.path);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: { content, success: true },
            timestamp: Date.now(),
          };
          break;

        case 'write':
          if (!cmd.path || cmd.content === undefined) {
            throw new Error('Path and content are required for write type');
          }
          await this.sandbox.writeFile(cmd.path, cmd.content);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: { success: true },
            timestamp: Date.now(),
          };
          break;

        case 'list':
          if (!cmd.path) {
            throw new Error('Path is required for list type');
          }
          const files = await this.sandbox.listFiles(cmd.path);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: { files, success: true },
            timestamp: Date.now(),
          };
          break;

        case 'delete':
          if (!cmd.path) {
            throw new Error('Path is required for delete type');
          }
          await this.sandbox.deleteFile(cmd.path);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: { success: true },
            timestamp: Date.now(),
          };
          break;

        case 'file_exists':
          if (!cmd.path) {
            throw new Error('Path is required for file_exists type');
          }
          const exists = await this.sandbox.fileExists(cmd.path);
          result = {
            commandId: cmd.id,
            type: 'success',
            result: { exists, success: true },
            timestamp: Date.now(),
          };
          break;

        case 'agent':
          if (!cmd.prompt) {
            throw new Error('Prompt is required for agent type');
          }
          
          // Initialize SDK for agent execution
          const sdk = new IntellaSDK();
          
          // Select agent type (default to 'claude' if not specified)
          const agentType = (cmd.agentType || 'claude') as AgentType;
          sdk.selectAgent(agentType);
          
          // Create task request
          const taskRequest: TaskRequest = {
            prompt: cmd.prompt,
            systemPrompt: cmd.options?.env?.SYSTEM_PROMPT,
            temperature: cmd.options?.env?.TEMPERATURE 
              ? parseFloat(cmd.options.env.TEMPERATURE) 
              : undefined,
            maxTokens: cmd.options?.env?.MAX_TOKENS
              ? parseInt(cmd.options.env.MAX_TOKENS, 10)
              : undefined,
          };
          
          // Stream agent response and publish chunks
          let fullResponse = '';
          for await (const chunk of sdk.streamTask(taskRequest, agentType)) {
            fullResponse += chunk.text;
            
            // Publish each chunk to Redis stream
            await publishStreamChunk(
              this.redisUrl,
              this.sandboxId,
              cmd.id,
              chunk.text,
              chunk.isDone
            );
          }
          
          // Publish final result
          result = {
            commandId: cmd.id,
            type: 'success',
            result: {
              stdout: fullResponse,
              stderr: '',
              exitCode: 0,
              executionTime: Date.now() - cmd.timestamp,
            },
            timestamp: Date.now(),
          };
          break;

        default:
          throw new Error(`Unknown command type: ${(cmd as any).type}`);
      }

      await publishResult(this.redisUrl, this.sandboxId, result);
    } catch (error) {
      await this.sendError(cmd.id, error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * Send error result
   */
  private async sendError(commandId: string, error: string): Promise<void> {
    const result: ResultMessage = {
      commandId,
      type: 'error',
      error,
      timestamp: Date.now(),
    };
    await publishResult(this.redisUrl, this.sandboxId, result);
  }

  /**
   * Get session state
   */
  getState(): SessionState {
    return {
      sandboxId: this.sandboxId,
      sessionId: this.sessionId,
      isActive: this.isActive,
      startedAt: this.startedAt,
    };
  }
}

/**
 * Session manager for multiple concurrent sessions
 */
export class SessionManager {
  private sessions: Map<string, SessionHandler> = new Map();
  private config = getConfig();

  /**
   * Register a new session
   */
  async registerSession(sandboxId: string, sessionId: string): Promise<void> {
    const key = `${sandboxId}:${sessionId}`;
    
    if (this.sessions.has(key)) {
      console.warn(`Session ${key} already registered`);
      return;
    }

    const handler = new SessionHandler(
      sandboxId,
      sessionId,
      this.config.sandboxDir,
      this.config.redisUrl
    );

    this.sessions.set(key, handler);
    await handler.start();

    if (this.config.logLevel === 'verbose') {
      console.log(`Registered session: ${key}`);
    }
  }

  /**
   * Unregister a session
   */
  async unregisterSession(sandboxId: string, sessionId: string): Promise<void> {
    const key = `${sandboxId}:${sessionId}`;
    const handler = this.sessions.get(key);

    if (handler) {
      await handler.stop();
      this.sessions.delete(key);

      if (this.config.logLevel === 'verbose') {
        console.log(`Unregistered session: ${key}`);
      }
    }
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): SessionState[] {
    return Array.from(this.sessions.values())
      .filter((h) => h.isActive)
      .map((h) => h.getState());
  }

  /**
   * Stop all sessions
   */
  async stopAll(): Promise<void> {
    const promises = Array.from(this.sessions.values()).map((h) => h.stop());
    await Promise.all(promises);
    this.sessions.clear();
  }
}
