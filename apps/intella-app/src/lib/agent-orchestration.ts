/**
 * Intella SDK integration helper for agent orchestration
 * Handles agent initialization, context building, and sandbox management
 */

import { IntellaSDK, type AgentType, type TaskRequest, type AgentConfig, type MessageContent, type TextPart, type FilePart } from '@intella/sdk';
import type { Segment, Session } from '@/db/schema';
import { SegmentsService } from '@/services/segments.service';
import { SandboxesService } from '@/services/sandboxes.service';
import type { Message, Attachment } from '@/types/sessions.types';

const segmentsService = new SegmentsService();
const sandboxesService = new SandboxesService();

/**
 * Initialize Intella SDK agent based on session configuration
 */
export async function initializeAgentForSession(
  sdk: IntellaSDK,
  sessionId: string,
  agentId?: string,
  modelId?: string
): Promise<void> {
  // Get agent config from database if agentId provided
  let agentConfig: AgentConfig = {};
  let sdkAgentType: AgentType = 'intella-lite'; // Default agent

  if (agentId) {
    // Map agentId to SDK agent type
    // This mapping might need adjustment based on your agent naming convention
    const agentTypeMap: Record<string, AgentType> = {
      'claude': 'claude',
      'codex': 'codex',
      'opencode': 'opencode',
      'intella-lite': 'intella-lite',
    };

    sdkAgentType = agentTypeMap[agentId.toLowerCase()] || 'intella-lite';

    // TODO: Load agent config from agentConfigs table if needed
    // For now, use basic config
    agentConfig = {
      model: modelId,
    };
  }

  // Configure the agent
  sdk.configureAgent(sdkAgentType, agentConfig);

  // Set as default agent
  sdk.setDefaultAgent(sdkAgentType);
}

/**
 * Build conversation context from session segments
 * Converts segments to SDK TaskRequest format
 * Note: This function is kept for backward compatibility but buildTaskRequestFromSegments
 * should be used for new code as it properly handles attachments
 */
export async function buildAgentContext(sessionId: string): Promise<{
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: MessageContent }>;
  systemPrompt?: string;
}> {
  // Get all segments for the session, ordered by creation time
  const segments = await segmentsService.findBySessionIdOrdered(sessionId, 'asc');

  const messages: Array<{ role: 'user' | 'assistant' | 'system'; content: MessageContent }> = [];
  let systemPrompt: string | undefined;

  for (const segment of segments) {
    // Skip tool calls and events - they're handled separately
    if (segment.type !== 'message') {
      continue;
    }

    // Extract attachments from segment
    const attachments = extractAttachmentsFromSegment(segment);
    const content = segment.content || '';

    // Map senderType to role
    let role: 'user' | 'assistant' | 'system';
    if (segment.senderType === 'user') {
      role = 'user';
    } else if (segment.senderType === 'agent' || segment.senderType === 'assistant') {
      role = 'assistant';
    } else if (segment.senderType === 'system') {
      role = 'system';
      // For system messages, use simple string content
      systemPrompt = content;
      continue; // System messages are separate
    } else {
      continue; // Skip other sender types
    }

    // Build message content with attachments
    const messageContent = buildMessageContent(content, attachments);
    messages.push({ role, content: messageContent });
  }

  return { messages, systemPrompt };
}

/**
 * Extract attachments from segment
 */
function extractAttachmentsFromSegment(segment: Segment): Attachment[] {
  const attachments: Attachment[] = [];

  // Check segmentData.contents first (preferred location)
  if (segment.segmentData && typeof segment.segmentData === 'object') {
    const segmentData = segment.segmentData as any;
    if (segmentData.contents && Array.isArray(segmentData.contents)) {
      for (const content of segmentData.contents) {
        if (content.type === 'attachment' && content.attachments && Array.isArray(content.attachments)) {
          attachments.push(...content.attachments);
        }
      }
    }
  }

  // Also check attachments field directly
  if (segment.attachments && typeof segment.attachments === 'object') {
    const segmentAttachments = segment.attachments as any;
    if (Array.isArray(segmentAttachments)) {
      attachments.push(...segmentAttachments);
    } else if (segmentAttachments.attachments && Array.isArray(segmentAttachments.attachments)) {
      attachments.push(...segmentAttachments.attachments);
    }
  }

  return attachments;
}

/**
 * Build message content with attachments support
 */
function buildMessageContent(text: string, attachments: Attachment[]): MessageContent {
  if (attachments.length === 0) {
    return text;
  }

  // Build attachment metadata string for prompt text
  const attachmentMetadata = attachments
    .map(att => `[Attached: ${att.file_name} (${att.mime_type})]`)
    .join(' ');

  const textWithMetadata = text ? `${text} ${attachmentMetadata}` : attachmentMetadata;

  // Build content array with text and file parts
  const contentParts: Array<TextPart | FilePart> = [];

  if (textWithMetadata) {
    contentParts.push({
      type: 'text',
      text: textWithMetadata,
    });
  }

  // Add file parts for each attachment
  for (const attachment of attachments) {
    // Extract base64 data from URI if it's a data URI
    let fileData: string | URL = attachment.uri;
    if (attachment.uri.startsWith('data:')) {
      // Extract base64 part from data URI (format: data:mime/type;base64,<data>)
      const base64Match = attachment.uri.match(/^data:[^;]+;base64,(.+)$/);
      if (base64Match) {
        fileData = base64Match[1];
      }
    }

    contentParts.push({
      type: 'file',
      data: fileData,
      filename: attachment.file_name,
      mediaType: attachment.mime_type,
    });
  }

  return contentParts;
}

/**
 * Convert segments to TaskRequest format for SDK
 */
export function buildTaskRequestFromSegments(
  segments: Segment[],
  newMessage?: string,
  systemPrompt?: string,
  newMessageAttachments?: Attachment[]
): TaskRequest {
  const messages: Array<{ role: 'user' | 'assistant' | 'system'; content: MessageContent }> = [];

  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }

  // Add historical messages
  for (const segment of segments) {
    if (segment.type !== 'message') {
      continue;
    }

    let role: 'user' | 'assistant' | 'system';
    if (segment.senderType === 'user') {
      role = 'user';
    } else if (segment.senderType === 'agent' || segment.senderType === 'assistant') {
      role = 'assistant';
    } else {
      continue;
    }

    // Extract attachments from segment
    const attachments = extractAttachmentsFromSegment(segment);
    const content = segment.content || '';

    // Build message content with attachments
    const messageContent = buildMessageContent(content, attachments);
    messages.push({ role, content: messageContent });
  }

  // Build prompt from new message if provided
  let prompt: string = '';
  if (newMessage) {
    const newMessageAttachmentsList = newMessageAttachments || [];
    
    // Always add the new message to messages array with full content (including attachments if any)
    const newMessageContent = buildMessageContent(newMessage, newMessageAttachmentsList);
    messages.push({ role: 'user', content: newMessageContent });
    
    // If there are attachments, use empty prompt to avoid duplication (message is already in messages array with FileParts)
    // If no attachments, use the text as prompt (BaseAgent will add it, but that's okay for backward compatibility)
    if (newMessageAttachmentsList.length > 0) {
      prompt = ''; // Empty prompt when attachments exist - message with FileParts is in messages array
    } else {
      prompt = newMessage; // Use text as prompt when no attachments
    }
  } else {
    // Use last user message as prompt
    const lastUserMessage = messages.filter(m => m.role === 'user').pop();
    if (lastUserMessage) {
      // Extract text from content (if it's an array, get text part)
      if (typeof lastUserMessage.content === 'string') {
        prompt = lastUserMessage.content;
      } else {
        const textPart = lastUserMessage.content.find(p => p.type === 'text');
        prompt = textPart ? textPart.text : '';
      }
    }
  }

  return {
    prompt,
    messages: messages.filter(m => m.role !== 'system'), // System prompt is separate
    systemPrompt: systemPrompt || (messages.find(m => m.role === 'system')?.content as string | undefined),
  };
}

/**
 * Get or create sandbox for session using Intella SDK
 * Returns sandbox connection info that can be used by tools
 */
export async function getOrCreateSandboxForSession(
  sdk: IntellaSDK,
  sessionId: string,
  userId: string,
  sandboxProvider: 'e2b' | 'daytona' = 'e2b',
  templateId?: string
): Promise<{ sandboxId: string; provider: string; connectionData: any }> {
  // Check for existing sandbox in DB
  const existing = await sandboxesService.findBySessionId(sessionId);

  if (existing && existing.sandboxId && existing.status === 'running') {
    // Update last activity
    await sandboxesService.updateLastActivity(existing.id, new Date());

    return {
      sandboxId: existing.sandboxId,
      provider: existing.provider || sandboxProvider,
      connectionData: existing.connectionData || {},
    };
  }

  // Create new sandbox via Intella SDK
  const sandboxProviderInstance = await sdk.initializeSandbox(sandboxProvider, {
    templateId: templateId || 'base',
    env: {},
  });

  // Get sandbox ID from the provider instance
  // The sandboxId is set during initialize, but we need to access it from the provider
  // Note: The SDK's initializeSandbox returns ISandboxProvider which has getSandboxId()
  const sandboxId = sandboxProviderInstance.getSandboxId();
  if (!sandboxId) {
    throw new Error('Failed to get sandbox ID from provider after initialization');
  }

  // Get connection data from provider
  const connectionData = {
    sandboxId,
    // Add any provider-specific connection info here
  };

  // Save to database
  const sandboxRecord = await sandboxesService.getOrCreateForSession({
    userId,
    sessionId,
    sandboxId,
    provider: sandboxProvider,
    status: 'running',
    templateId: templateId || null,
    config: {},
    metadata: {},
    cost: {},
    connectionData: connectionData as any,
    lastActivityAt: new Date(),
    terminatedAt: null,
  });

  return {
    sandboxId,
    provider: sandboxProvider,
    connectionData,
  };
}

/**
 * Helper to get session sandbox for tools that need it
 */
export async function getSessionSandbox(sessionId: string) {
  const sandbox = await sandboxesService.findBySessionId(sessionId);
  
  if (!sandbox) {
    return null;
  }

  return {
    id: sandbox.id,
    sandboxId: sandbox.sandboxId,
    provider: sandbox.provider,
    status: sandbox.status,
    connectionData: sandbox.connectionData,
  };
}

