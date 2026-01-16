import { generateText, streamText, type LanguageModel, type ModelMessage } from 'ai';
import type { AgentType, AgentConfig, TaskRequest, TaskResponse, StreamChunk, IAgent, MessageContent } from '../types.js';

/**
 * Abstract base class for all agents
 * Provides common functionality using AI SDK v6
 */
export abstract class BaseAgent implements IAgent {
  protected config: AgentConfig;
  public readonly type: AgentType;

  constructor(type: AgentType, config: AgentConfig = {}) {
    this.type = type;
    this.config = { ...config };
  }

  /**
   * Get the language model instance
   * Must be implemented by subclasses
   */
  abstract getModel(): LanguageModel | Promise<LanguageModel>;

  /**
   * Execute a task and return the response
   */
  async execute(request: TaskRequest): Promise<TaskResponse> {
    const model = await Promise.resolve(this.getModel());
    const messages = this.buildMessages(request);

    const result = await generateText({
      model,
      messages,
      temperature: request.temperature ?? this.config.temperature,
      maxOutputTokens: request.maxTokens ?? this.config.maxTokens,
    });

    return {
      text: result.text,
      agentType: this.type,
      metadata: {
        usage: result.usage,
        finishReason: result.finishReason,
      },
    };
  }

  /**
   * Stream a task execution
   */
  async *stream(request: TaskRequest): AsyncIterable<StreamChunk> {
    const model = await Promise.resolve(this.getModel());
    const messages = this.buildMessages(request);

    const result = streamText({
      model,
      messages,
      temperature: request.temperature ?? this.config.temperature,
      maxOutputTokens: request.maxTokens ?? this.config.maxTokens,
    });

    let fullText = '';
    for await (const chunk of result.fullStream) {
      console.log('chunk', chunk);
      let text = '';
      if (chunk.type === 'text-delta' || 'text' in chunk) {
        fullText += chunk.text;
        text = chunk.text;
      }
      yield {
        id: `chunk-${Date.now()*1}`,
        text: text,
        agentType: this.type,
        isDone: false,
      };
    }

    // Final chunk to indicate completion
    yield {
      id: `chunk-${Date.now()*1}`,
      text: '',
      agentType: this.type,
      isDone: true,
    };
  }

  /**
   * Configure the agent
   */
  configure(config: AgentConfig): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): AgentConfig {
    return { ...this.config };
  }

  /**
   * Convert TaskRequest content to AI SDK ModelMessage content format
   */
  private convertContent(content: MessageContent): string | Array<{ type: 'text'; text: string } | { type: 'file'; data: string | Uint8Array | ArrayBuffer | Buffer | URL; filename?: string; mediaType: string }> {
    // If content is a string, return as-is
    if (typeof content === 'string') {
      return content;
    }

    // If content is an array, convert to AI SDK format
    return content.map(part => {
      if (part.type === 'text') {
        return {
          type: 'text' as const,
          text: part.text,
        };
      } else if (part.type === 'file') {
        return {
          type: 'file' as const,
          data: part.data,
          filename: part.filename,
          mediaType: part.mediaType,
        };
      }
      // Fallback for unknown types
      return {
        type: 'text' as const,
        text: String(part),
      };
    });
  }

  /**
   * Build messages array from request
   */
  protected buildMessages(request: TaskRequest): ModelMessage[] {
    const messages: ModelMessage[] = [];

    // Add system prompt if provided
    if (request.systemPrompt) {
      messages.push({
        role: 'system',
        content: request.systemPrompt,
      });
    }

    // Add previous messages if provided
    if (request.messages && request.messages.length > 0) {
      for (const msg of request.messages) {
        // Skip system messages in the messages array (they're handled separately)
        if (msg.role === 'system') {
          continue;
        }

        messages.push({
          role: msg.role,
          content: this.convertContent(msg.content),
        });
      }
    }

    // Add the main prompt as user message (only if not empty)
    // If prompt is empty, the message is likely already in the messages array
    if (request.prompt && request.prompt.trim()) {
      messages.push({
        role: 'user',
        content: request.prompt,
      });
    }

    return messages;
  }
}

