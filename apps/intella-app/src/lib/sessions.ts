/**
 * Session utility functions
 * Handle conversion between Message interface and Segment database records
 */

import type { Message, Content, Attachment, DataAnnotation } from '@/types/sessions.types';
import type { NewSegment } from '@/db/schema';
import { SessionsService } from '@/services/sessions.service';

const sessionsService = new SessionsService();

/**
 * Generate session title from first user message
 */
export function generateSessionTitle(messages: Message[]): string {
  const firstUserMessage = messages.find(msg => msg.role === 'user');
  if (!firstUserMessage) {
    return 'New Session';
  }

  const firstTextContent = firstUserMessage.contents.find(
    content => content.type === 'text' && content.text
  );

  if (!firstTextContent?.text) {
    return 'New Session';
  }

  return sessionsService.generateTitle(firstTextContent.text);
}

/**
 * Generate session slug from title
 * @param title - The title to generate slug from
 * @param sessionId - Optional session ID to append last 6 characters
 */
export function generateSessionSlug(title: string, sessionId?: string): string {
  return sessionsService.generateSlug(title, sessionId);
}

/**
 * Extract text content from message contents
 */
function extractTextContent(contents: Content[]): string {
  // Combine all 'text' type content into a single string
  return contents
    .filter(c => c.type === 'text' && c.text)
    .map(c => c.text)
    .join('\n')
    .trim();
}

/**
 * Convert Message to NewSegment for database insertion
 */
export function convertMessageToSegment(
  message: Message,
  sessionId: string,
  agentId: string,
  modelId: string,
  userId: string,
): NewSegment {
  const textContent = extractTextContent(message.contents);
  const attachments = message.contents
    .filter(c => c.type === 'attachment' && c.attachments)
    .flatMap(c => c.attachments || []);

  const dataAnnotations = message.contents
    .filter(c => c.type === 'data-annotation' && c.data)
    .flatMap(c => c.data || []);

  return {
    sessionId,
    mode: 'chat', // Default mode for initial messages
    type: 'message', // Default type for messages
    status: message.role === 'user' ? 'completed' : 'pending',
    senderId: message.role === 'user' ? userId : `${agentId}/${modelId}`, // User ID would be set from session
    senderType: message.role === 'user' ? 'user' : 'agent',
    content: textContent,
    attachments: attachments.length > 0 ? attachments as any : {},
    segmentData: {
      contents: message.contents,
      dataAnnotations: dataAnnotations.length > 0 ? dataAnnotations as any : {},
      attachments: attachments.length > 0 ? attachments as any : {},
    },
    checksum: null,
    agentId: null,
    modelId: null,
    cost: {},
    metadata: {},
  };
}

/**
 * Convert array of Messages to array of NewSegments
 */
export function convertMessagesToSegments(
  messages: Message[],
  sessionId: string,
  agentId: string,
  modelId: string,
  userId: string,
): NewSegment[] {
  const segments: NewSegment[] = [];

  for (const message of messages) {
    const segment = convertMessageToSegment(
      message,
      sessionId,
      agentId,
      modelId,
      userId
    );
    segments.push(segment);1
  }

  return segments;
}

/**
 * Create segments from messages, handling parent relationships properly
 * This function creates segments sequentially to maintain parent-child relationships
 */
export async function createSegmentsFromMessages(
  messages: Message[],
  sessionId: string,
  agentId: string,
  modelId: string,
  userId: string,
  createSegment: (segment: NewSegment) => Promise<{ id: string }>
): Promise<{ id: string }[]> {
  const createdSegments: { id: string }[] = [];

  for (const message of messages) {
    const segmentData = convertMessageToSegment(
      message,
      sessionId,
      agentId,
      modelId,
      userId
    );

    const created = await createSegment(segmentData);
    createdSegments.push(created);
  }

  return createdSegments;
}

